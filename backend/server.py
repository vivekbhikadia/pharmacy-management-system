from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
from io import BytesIO
import openpyxl
import base64
import json

import re

# Import for OCR with GPT Vision
from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI(title="MedRemind Pro API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ==================== MODELS ====================

class Medicine(BaseModel):
    name: str
    dose: str
    frequency: str
    days: int
    timing: str

class Attachment(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    filename: str
    file_type: str  # pdf, image, etc.
    file_size: int = 0
    uploaded_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    # Store base64 data for small files, or file path for larger ones
    data: Optional[str] = None

class PatientBase(BaseModel):
    name: str
    phone: str
    age: Optional[int] = None
    gender: Optional[str] = None
    doctor: Optional[str] = None
    prescription_date: Optional[str] = None
    reminder_time: str = "08:00"
    reminder_paused: bool = False
    medicines: List[Medicine] = []
    attachments: List[Attachment] = []  # New field for file attachments

class PatientCreate(PatientBase):
    pass

class Patient(PatientBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class PatientUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    doctor: Optional[str] = None
    prescription_date: Optional[str] = None
    reminder_time: Optional[str] = None
    reminder_paused: Optional[bool] = None
    medicines: Optional[List[Medicine]] = None
    attachments: Optional[List[Attachment]] = None  # New field

class ReminderHistoryCreate(BaseModel):
    patient_id: str
    patient_name: str
    phone: str
    medicines_sent: str
    status: str = "Sent"

class ReminderHistory(ReminderHistoryCreate):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    sent_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class SettingsModel(BaseModel):
    whatsapp_api_key: Optional[str] = ""
    whatsapp_phone_id: Optional[str] = ""
    default_reminder_time: str = "08:00"
    low_days_alert: int = 3
    message_template: str = """🏥 *MedRemind Pro*

Dear {name}, 

Your daily medicine reminder:
{medicine_list}

💊 Please take your medicines as prescribed.
📅 Days remaining: {days_left}

— Your Pharmacist"""

class DashboardStats(BaseModel):
    total_patients: int
    wa_sent_today: int
    low_medicine_count: int
    expired_count: int

# Stock Models
class StockItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    product_name: str
    product_pack: Optional[str] = ""
    mrp: Optional[float] = 0
    batch: Optional[str] = ""
    expiry: Optional[str] = ""
    qty: int = 0
    rate: Optional[float] = 0
    amount: Optional[float] = 0
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class StockItemCreate(BaseModel):
    product_name: str
    product_pack: Optional[str] = ""
    mrp: Optional[float] = 0
    batch: Optional[str] = ""
    expiry: Optional[str] = ""
    qty: int = 0
    rate: Optional[float] = 0
    amount: Optional[float] = 0

class OrderItem(BaseModel):
    medicine_name: str
    patient_name: str
    patient_phone: str
    required_quantity: int
    current_stock: int
    shortage: int
    status: str  # "out_of_stock" or "low_stock"

# ==================== ROUTES ====================

@api_router.get("/")
async def root():
    return {"message": "MedRemind Pro API is running"}

# ---------- PATIENTS ----------
@api_router.post("/patients", response_model=Patient)
async def create_patient(patient_data: PatientCreate):
    patient = Patient(**patient_data.model_dump())
    doc = patient.model_dump()
    await db.patients.insert_one(doc)
    return patient

@api_router.get("/patients", response_model=List[Patient])
async def get_patients():
    patients = await db.patients.find({}, {"_id": 0}).to_list(1000)
    return patients

@api_router.get("/patients/{patient_id}", response_model=Patient)
async def get_patient(patient_id: str):
    patient = await db.patients.find_one({"id": patient_id}, {"_id": 0})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return patient

@api_router.put("/patients/{patient_id}", response_model=Patient)
async def update_patient(patient_id: str, patient_data: PatientUpdate):
    existing = await db.patients.find_one({"id": patient_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    update_data = {k: v for k, v in patient_data.model_dump().items() if v is not None}
    if update_data:
        await db.patients.update_one({"id": patient_id}, {"$set": update_data})
    
    updated = await db.patients.find_one({"id": patient_id}, {"_id": 0})
    return updated

@api_router.delete("/patients/{patient_id}")
async def delete_patient(patient_id: str):
    result = await db.patients.delete_one({"id": patient_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Patient not found")
    return {"message": "Patient deleted successfully"}

# ---------- PATIENT ATTACHMENTS ----------
@api_router.post("/patients/{patient_id}/attachments")
async def upload_patient_attachment(patient_id: str, file: UploadFile = File(...)):
    """Upload a file attachment for a patient (PDF, images, etc.)"""
    # Check patient exists
    patient = await db.patients.find_one({"id": patient_id}, {"_id": 0})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    # Validate file type
    allowed_types = ['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp', 
                     'video/mp4', 'video/quicktime', 'audio/mpeg', 'audio/wav']
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail=f"File type not allowed. Allowed: PDF, Images, Videos, Audio")
    
    # Read file content
    content = await file.read()
    file_size = len(content)
    
    # Max file size 10MB
    if file_size > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large. Maximum size is 10MB")
    
    # Convert to base64 for storage
    file_base64 = base64.b64encode(content).decode('utf-8')
    
    # Determine file type category
    if 'pdf' in file.content_type:
        file_type = 'pdf'
    elif 'image' in file.content_type:
        file_type = 'image'
    elif 'video' in file.content_type:
        file_type = 'video'
    elif 'audio' in file.content_type:
        file_type = 'audio'
    else:
        file_type = 'other'
    
    # Create attachment record
    attachment = Attachment(
        filename=file.filename,
        file_type=file_type,
        file_size=file_size,
        data=file_base64
    )
    
    # Add to patient's attachments
    attachments = patient.get("attachments", [])
    attachments.append(attachment.model_dump())
    
    await db.patients.update_one(
        {"id": patient_id},
        {"$set": {"attachments": attachments}}
    )
    
    return {
        "message": "File uploaded successfully",
        "attachment": {
            "id": attachment.id,
            "filename": attachment.filename,
            "file_type": attachment.file_type,
            "file_size": attachment.file_size
        }
    }

@api_router.get("/patients/{patient_id}/attachments/{attachment_id}")
async def get_patient_attachment(patient_id: str, attachment_id: str):
    """Get a specific attachment for download"""
    patient = await db.patients.find_one({"id": patient_id}, {"_id": 0})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    attachments = patient.get("attachments", [])
    attachment = next((a for a in attachments if a.get("id") == attachment_id), None)
    
    if not attachment:
        raise HTTPException(status_code=404, detail="Attachment not found")
    
    return attachment

@api_router.delete("/patients/{patient_id}/attachments/{attachment_id}")
async def delete_patient_attachment(patient_id: str, attachment_id: str):
    """Delete an attachment from a patient"""
    patient = await db.patients.find_one({"id": patient_id}, {"_id": 0})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    attachments = patient.get("attachments", [])
    new_attachments = [a for a in attachments if a.get("id") != attachment_id]
    
    if len(new_attachments) == len(attachments):
        raise HTTPException(status_code=404, detail="Attachment not found")
    
    await db.patients.update_one(
        {"id": patient_id},
        {"$set": {"attachments": new_attachments}}
    )
    
    return {"message": "Attachment deleted successfully"}

# ---------- DASHBOARD STATS ----------
@api_router.get("/stats", response_model=DashboardStats)
async def get_dashboard_stats():
    patients = await db.patients.find({}, {"_id": 0}).to_list(1000)
    
    total_patients = len(patients)
    low_medicine_count = 0
    expired_count = 0
    
    for p in patients:
        medicines = p.get("medicines", [])
        if medicines:
            min_days = min(m.get("days", 0) for m in medicines)
            if min_days <= 0:
                expired_count += 1
            elif min_days <= 3:
                low_medicine_count += 1
    
    # Count today's sent reminders
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
    wa_sent_today = await db.reminder_history.count_documents({
        "sent_at": {"$gte": today_start}
    })
    
    return DashboardStats(
        total_patients=total_patients,
        wa_sent_today=wa_sent_today,
        low_medicine_count=low_medicine_count,
        expired_count=expired_count
    )

# ---------- REMINDER HISTORY ----------
@api_router.post("/history", response_model=ReminderHistory)
async def create_reminder_history(history_data: ReminderHistoryCreate):
    history = ReminderHistory(**history_data.model_dump())
    doc = history.model_dump()
    await db.reminder_history.insert_one(doc)
    return history

@api_router.get("/history", response_model=List[ReminderHistory])
async def get_reminder_history():
    history = await db.reminder_history.find({}, {"_id": 0}).sort("sent_at", -1).to_list(100)
    return history

# ---------- SETTINGS ----------
@api_router.get("/settings", response_model=SettingsModel)
async def get_settings():
    settings = await db.settings.find_one({"type": "app_settings"}, {"_id": 0})
    if not settings:
        return SettingsModel()
    return SettingsModel(**settings)

@api_router.put("/settings", response_model=SettingsModel)
async def update_settings(settings_data: SettingsModel):
    doc = settings_data.model_dump()
    doc["type"] = "app_settings"
    await db.settings.update_one(
        {"type": "app_settings"},
        {"$set": doc},
        upsert=True
    )
    return settings_data

# ---------- BACKUP & RESTORE ----------
class BackupData(BaseModel):
    patients: List[dict] = []
    stock: List[dict] = []
    history: List[dict] = []
    settings: dict = {}
    backup_date: str = ""
    version: str = "1.0"

@api_router.get("/backup")
async def create_backup():
    """Create a backup of all data (patients, stock, history, settings)"""
    try:
        # Fetch all data from collections
        patients = await db.patients.find({}, {"_id": 0}).to_list(10000)
        stock = await db.stock.find({}, {"_id": 0}).to_list(50000)
        history = await db.reminder_history.find({}, {"_id": 0}).to_list(10000)
        settings_doc = await db.settings.find_one({"type": "app_settings"}, {"_id": 0})
        
        backup = BackupData(
            patients=patients,
            stock=stock,
            history=history,
            settings=settings_doc or {},
            backup_date=datetime.now(timezone.utc).isoformat(),
            version="1.0"
        )
        
        return backup.model_dump()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Backup failed: {str(e)}")

@api_router.post("/restore")
async def restore_backup(backup_data: BackupData):
    """Restore data from a backup file"""
    try:
        restored_counts = {
            "patients": 0,
            "stock": 0,
            "history": 0,
            "settings": False
        }
        
        # Restore patients
        if backup_data.patients:
            await db.patients.delete_many({})
            await db.patients.insert_many(backup_data.patients)
            restored_counts["patients"] = len(backup_data.patients)
        
        # Restore stock
        if backup_data.stock:
            await db.stock.delete_many({})
            await db.stock.insert_many(backup_data.stock)
            restored_counts["stock"] = len(backup_data.stock)
        
        # Restore history
        if backup_data.history:
            await db.reminder_history.delete_many({})
            await db.reminder_history.insert_many(backup_data.history)
            restored_counts["history"] = len(backup_data.history)
        
        # Restore settings
        if backup_data.settings and len(backup_data.settings) > 0:
            backup_data.settings["type"] = "app_settings"
            await db.settings.update_one(
                {"type": "app_settings"},
                {"$set": backup_data.settings},
                upsert=True
            )
            restored_counts["settings"] = True
        
        return {
            "message": "Backup restored successfully",
            "restored": restored_counts,
            "backup_date": backup_data.backup_date
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Restore failed: {str(e)}")

# ---------- DECREMENT MEDICINE DAYS ----------
@api_router.post("/patients/{patient_id}/decrement-days")
async def decrement_medicine_days(patient_id: str):
    """Decrement medicine days by 1 for all medicines of a patient"""
    patient = await db.patients.find_one({"id": patient_id}, {"_id": 0})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    medicines = patient.get("medicines", [])
    for med in medicines:
        if med.get("days", 0) > 0:
            med["days"] -= 1
    
    await db.patients.update_one({"id": patient_id}, {"$set": {"medicines": medicines}})
    return {"message": "Medicine days decremented"}

# ---------- STOCK MANAGEMENT ----------
def normalize_medicine_name(name: str) -> str:
    """Normalize medicine name for matching (lowercase, remove extra spaces)"""
    return ' '.join(name.lower().strip().split())

def extract_quantity(value) -> int:
    """Extract numeric quantity from values like '10 tablet', '5', '20 tablets'"""
    if value is None:
        return 0
    
    value_str = str(value).strip()
    
    # Try direct int conversion first
    try:
        return int(value_str)
    except (ValueError, TypeError):
        pass
    
    # Extract numbers from string like "10 tablet", "5 tablets", "20"
    numbers = re.findall(r'\d+', value_str)
    if numbers:
        return int(numbers[0])
    
    return 0

def medicine_matches(stock_name: str, patient_med_name: str) -> bool:
    """Check if stock medicine matches patient medicine (partial match)"""
    stock_normalized = normalize_medicine_name(stock_name)
    patient_normalized = normalize_medicine_name(patient_med_name)
    
    # Check if either contains the other (partial matching)
    return (stock_normalized in patient_normalized or 
            patient_normalized in stock_normalized or
            stock_normalized == patient_normalized)

def extract_float(value) -> float:
    """Extract float value from cell"""
    if value is None:
        return 0.0
    try:
        return float(value)
    except (ValueError, TypeError):
        # Try to extract number from string
        numbers = re.findall(r'[\d.]+', str(value))
        if numbers:
            try:
                return float(numbers[0])
            except ValueError:
                return 0.0
        return 0.0

@api_router.post("/stock/upload")
async def upload_stock_file(file: UploadFile = File(...)):
    """Upload Excel file with stock data - supports format: Product Name, Product Pack, MRP, Batch, Expiry, Qty, Rate, Amount"""
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="Only Excel files (.xlsx, .xls) are supported")
    
    try:
        contents = await file.read()
        workbook = openpyxl.load_workbook(BytesIO(contents))
        sheet = workbook.active
        
        # Clear existing stock
        await db.stock.delete_many({})
        
        stock_items = []
        rows_processed = 0
        
        # Try to detect column headers
        header_row = list(sheet.iter_rows(min_row=1, max_row=1, values_only=True))[0]
        
        # Column index mapping - default positions
        col_mapping = {
            'product_name': 0,
            'product_pack': 1,
            'mrp': 2,
            'batch': 3,
            'expiry': 4,
            'qty': 5,
            'rate': 6,
            'amount': 7
        }
        
        # Try to detect columns from headers
        if header_row:
            for idx, header in enumerate(header_row):
                if header:
                    header_lower = str(header).lower().strip()
                    if any(keyword in header_lower for keyword in ['product name', 'medicine', 'name', 'item', 'description', 'drug']):
                        col_mapping['product_name'] = idx
                    elif any(keyword in header_lower for keyword in ['product pack', 'pack', 'packing', 'unit']):
                        col_mapping['product_pack'] = idx
                    elif 'mrp' in header_lower or 'price' in header_lower:
                        col_mapping['mrp'] = idx
                    elif 'batch' in header_lower:
                        col_mapping['batch'] = idx
                    elif 'expiry' in header_lower or 'exp' in header_lower:
                        col_mapping['expiry'] = idx
                    elif 'qty' in header_lower or 'quantity' in header_lower or 'stock' in header_lower:
                        col_mapping['qty'] = idx
                    elif 'rate' in header_lower:
                        col_mapping['rate'] = idx
                    elif 'amount' in header_lower or 'total' in header_lower:
                        col_mapping['amount'] = idx
        
        # Process data rows (skip header)
        for row_idx, row in enumerate(sheet.iter_rows(min_row=2, values_only=True), start=2):
            if len(row) <= col_mapping['product_name'] or row[col_mapping['product_name']] is None:
                continue
            
            product_name = str(row[col_mapping['product_name']]).strip()
            
            # Skip empty names or header-like rows
            if not product_name or product_name.lower() in ['description', 'medicine name', 'name', 'item', 'product name']:
                continue
            
            # Extract all fields
            product_pack = ""
            if len(row) > col_mapping['product_pack'] and row[col_mapping['product_pack']] is not None:
                product_pack = str(row[col_mapping['product_pack']]).strip()
            
            mrp = 0.0
            if len(row) > col_mapping['mrp'] and row[col_mapping['mrp']] is not None:
                mrp = extract_float(row[col_mapping['mrp']])
            
            batch = ""
            if len(row) > col_mapping['batch'] and row[col_mapping['batch']] is not None:
                batch = str(row[col_mapping['batch']]).strip()
            
            expiry = ""
            if len(row) > col_mapping['expiry'] and row[col_mapping['expiry']] is not None:
                expiry_val = row[col_mapping['expiry']]
                # Handle date objects
                if hasattr(expiry_val, 'strftime'):
                    expiry = expiry_val.strftime('%m/%Y')
                else:
                    expiry = str(expiry_val).strip()
            
            qty = 0
            if len(row) > col_mapping['qty'] and row[col_mapping['qty']] is not None:
                qty = extract_quantity(row[col_mapping['qty']])
            
            rate = 0.0
            if len(row) > col_mapping['rate'] and row[col_mapping['rate']] is not None:
                rate = extract_float(row[col_mapping['rate']])
            
            amount = 0.0
            if len(row) > col_mapping['amount'] and row[col_mapping['amount']] is not None:
                amount = extract_float(row[col_mapping['amount']])
            
            if product_name:
                stock_item = StockItem(
                    product_name=product_name,
                    product_pack=product_pack,
                    mrp=mrp,
                    batch=batch,
                    expiry=expiry,
                    qty=qty,
                    rate=rate,
                    amount=amount
                )
                stock_items.append(stock_item.model_dump())
                rows_processed += 1
        
        if stock_items:
            await db.stock.insert_many(stock_items)
        
        return {
            "message": "Stock file uploaded successfully",
            "items_imported": rows_processed,
            "filename": file.filename
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing file: {str(e)}")

@api_router.get("/stock", response_model=List[StockItem])
async def get_stock(search: Optional[str] = None):
    """Get all stock items with optional search by product name"""
    query = {}
    if search:
        # Case-insensitive partial match search
        query["product_name"] = {"$regex": search, "$options": "i"}
    
    stock = await db.stock.find(query, {"_id": 0}).to_list(50000)  # Increased limit for large stock files
    return stock

@api_router.post("/stock", response_model=StockItem)
async def add_stock_item(item: StockItemCreate):
    """Manually add a stock item"""
    stock_item = StockItem(**item.model_dump())
    await db.stock.insert_one(stock_item.model_dump())
    return stock_item

@api_router.put("/stock/{item_id}")
async def update_stock_item(item_id: str, item: StockItemCreate):
    """Update stock item"""
    update_data = item.model_dump()
    result = await db.stock.update_one(
        {"id": item_id},
        {"$set": update_data}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Stock item not found")
    return {"message": "Stock updated successfully"}

@api_router.delete("/stock/{item_id}")
async def delete_stock_item(item_id: str):
    """Delete a stock item"""
    result = await db.stock.delete_one({"id": item_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Stock item not found")
    return {"message": "Stock item deleted"}

@api_router.delete("/stock")
async def clear_stock():
    """Clear all stock items"""
    await db.stock.delete_many({})
    return {"message": "All stock cleared"}

@api_router.get("/stock/check-availability")
async def check_medicine_availability():
    """Check availability of all patient medicines against stock.
    Logic: If stock qty < required qty (dose × days), mark as low_stock or out_of_stock
    """
    patients = await db.patients.find({}, {"_id": 0}).to_list(1000)
    stock_items = await db.stock.find({}, {"_id": 0}).to_list(50000)  # Increased limit for large stock files
    
    # Create stock lookup dict using normalized names
    stock_dict = {normalize_medicine_name(s["product_name"]): s for s in stock_items}
    
    availability = []
    
    for patient in patients:
        for med in patient.get("medicines", []):
            med_name = med.get("name", "")
            dose_str = med.get("dose", "1")
            days = med.get("days", 0)
            
            # Calculate required quantity = dose (extract number) × days
            dose_num = extract_quantity(dose_str)
            if dose_num == 0:
                dose_num = 1  # Default to 1 if can't parse dose
            required_qty = dose_num * days
            
            # Find matching stock item
            matched_stock = None
            for stock_name, stock_item in stock_dict.items():
                if medicine_matches(stock_name, med_name):
                    matched_stock = stock_item
                    break
            
            if matched_stock:
                stock_qty = matched_stock.get("qty", 0)
                if stock_qty <= 0:
                    status = "out_of_stock"
                elif stock_qty < required_qty:
                    status = "low_stock"
                else:
                    status = "in_stock"
            else:
                status = "not_found"
                stock_qty = 0
            
            availability.append({
                "patient_id": patient.get("id"),
                "patient_name": patient.get("name"),
                "medicine_name": med_name,
                "stock_quantity": stock_qty,
                "required_quantity": required_qty,
                "status": status
            })
    
    return availability

@api_router.get("/stock/order-list", response_model=List[OrderItem])
async def get_order_list():
    """Get list of medicines that need to be ordered.
    Criteria: stock qty < required qty (dose × days) OR not in stock file
    """
    patients = await db.patients.find({}, {"_id": 0}).to_list(1000)
    stock_items = await db.stock.find({}, {"_id": 0}).to_list(50000)  # Increased limit for large stock files
    
    # Create stock lookup dict
    stock_dict = {normalize_medicine_name(s["product_name"]): s for s in stock_items}
    
    order_list = []
    
    for patient in patients:
        for med in patient.get("medicines", []):
            med_name = med.get("name", "")
            dose_str = med.get("dose", "1")
            days = med.get("days", 0)
            
            # Calculate required quantity = dose × days
            dose_num = extract_quantity(dose_str)
            if dose_num == 0:
                dose_num = 1
            required_qty = dose_num * days
            
            # Find matching stock item
            matched_stock = None
            for stock_name, stock_item in stock_dict.items():
                if medicine_matches(stock_name, med_name):
                    matched_stock = stock_item
                    break
            
            current_stock = matched_stock.get("qty", 0) if matched_stock else 0
            
            # Add to order list if stock is insufficient for the required quantity
            if current_stock < required_qty or matched_stock is None:
                shortage = required_qty - current_stock
                order_item = OrderItem(
                    medicine_name=med_name,
                    patient_name=patient.get("name", ""),
                    patient_phone=patient.get("phone", ""),
                    required_quantity=required_qty,
                    current_stock=current_stock,
                    shortage=shortage if shortage > 0 else required_qty,
                    status="out_of_stock" if current_stock == 0 or matched_stock is None else "low_stock"
                )
                order_list.append(order_item)
    
    # Sort by status (out_of_stock first) then by medicine name
    order_list.sort(key=lambda x: (0 if x.status == "out_of_stock" else 1, x.medicine_name))
    
    return order_list

# ---------- OCR / PRESCRIPTION SCANNING ----------
class OCRRequest(BaseModel):
    image_base64: str  # Base64 encoded image

class ExtractedMedicine(BaseModel):
    name: str  # Medicine/Product name
    qty: int = 0  # Total quantity (number of tablets/capsules)
    dose: str = "1 tablet"
    frequency: str = "Once daily"
    timing: str = "After food"
    days: int = 30

class OCRResponse(BaseModel):
    success: bool
    medicines: List[ExtractedMedicine] = []
    raw_text: str = ""
    error: str = ""

@api_router.post("/ocr/scan", response_model=OCRResponse)
async def scan_prescription(request: OCRRequest):
    """Scan prescription image using GPT Vision and extract medicine details"""
    try:
        api_key = os.environ.get('EMERGENT_LLM_KEY')
        if not api_key:
            raise HTTPException(status_code=500, detail="OCR service not configured")
        
        # Initialize GPT Vision chat
        chat = LlmChat(
            api_key=api_key,
            session_id=f"ocr-{uuid.uuid4()}",
            system_message="""You are a medical prescription/bill OCR assistant. Your task is to extract medicine information from prescription or pharmacy bill images.

For each medicine found, extract:
- name: The medicine/product name with strength (e.g., "Paracetamol 500mg", "TELMIKAA 20 TAB", "Metformin 1000mg")
- qty: Total quantity of tablets/capsules/units mentioned (e.g., if bill says "30 tablets" or "Qty: 30", extract 30)
- dose: How many to take per dose (e.g., "1 tablet", "2 capsules") - default "1 tablet" if not specified
- frequency: How often to take (e.g., "Once daily", "Twice daily", "Three times daily") - default "Once daily" if not specified
- timing: When to take (e.g., "Before food", "After food", "Morning", "Night") - default "After food" if not specified
- days: Duration in days - calculate from qty/dose if not specified, or default to 30

IMPORTANT: Focus on extracting the medicine NAME and QTY (quantity) accurately. These are the most important fields.

Return ONLY a valid JSON array. Example:
[
  {"name": "Paracetamol 500mg", "qty": 30, "dose": "1 tablet", "frequency": "Twice daily", "timing": "After food", "days": 15},
  {"name": "TELMIKAA 20 TAB", "qty": 60, "dose": "1 tablet", "frequency": "Once daily", "timing": "Morning", "days": 60}
]

If you cannot read the image or find no medicines, return an empty array: []
Do not include any explanation, only the JSON array."""
        ).with_model("openai", "gpt-4o")
        
        # Create image content from base64
        # Remove data URL prefix if present
        image_data = request.image_base64
        if "," in image_data:
            image_data = image_data.split(",")[1]
        
        image_content = ImageContent(image_base64=image_data)
        
        # Send message with image using file_contents parameter
        user_message = UserMessage(
            text="Extract all medicine information from this prescription/bill image. Focus on medicine NAME and QTY (quantity). Return only a JSON array.",
            file_contents=[image_content]
        )
        
        response = await chat.send_message(user_message)
        
        # Parse the response
        raw_text = response.strip()
        
        # Try to extract JSON from response
        medicines = []
        try:
            # Handle response that might have markdown code blocks
            json_text = raw_text
            if "```json" in json_text:
                json_text = json_text.split("```json")[1].split("```")[0]
            elif "```" in json_text:
                json_text = json_text.split("```")[1].split("```")[0]
            
            parsed = json.loads(json_text.strip())
            
            if isinstance(parsed, list):
                for med in parsed:
                    medicines.append(ExtractedMedicine(
                        name=med.get("name", "Unknown Medicine"),
                        qty=int(med.get("qty", 0)),
                        dose=med.get("dose", "1 tablet"),
                        frequency=med.get("frequency", "Once daily"),
                        timing=med.get("timing", "After food"),
                        days=int(med.get("days", 30))
                    ))
        except json.JSONDecodeError:
            logger.warning(f"Failed to parse OCR response as JSON: {raw_text[:200]}")
        
        return OCRResponse(
            success=True,
            medicines=medicines,
            raw_text=raw_text
        )
        
    except Exception as e:
        logger.error(f"OCR scan error: {str(e)}")
        return OCRResponse(
            success=False,
            medicines=[],
            raw_text="",
            error=str(e)
        )

# Include the router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
