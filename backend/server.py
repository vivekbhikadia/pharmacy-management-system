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

import re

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

@api_router.post("/stock/upload")
async def upload_stock_file(file: UploadFile = File(...)):
    """Upload Excel file with stock data (Description/Medicine Name, Qty/Quantity)"""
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
        
        # Find medicine name column (could be: description, medicine name, name, item, product)
        name_col_idx = 0
        qty_col_idx = 1
        
        if header_row:
            for idx, header in enumerate(header_row):
                if header:
                    header_lower = str(header).lower().strip()
                    if any(keyword in header_lower for keyword in ['description', 'medicine', 'name', 'item', 'product', 'drug']):
                        name_col_idx = idx
                    elif any(keyword in header_lower for keyword in ['qty', 'quantity', 'stock', 'count', 'tablet', 'unit']):
                        qty_col_idx = idx
        
        # Process data rows (skip header)
        for row_idx, row in enumerate(sheet.iter_rows(min_row=2, values_only=True), start=2):
            if len(row) <= name_col_idx or row[name_col_idx] is None:
                continue
            
            medicine_name = str(row[name_col_idx]).strip()
            
            # Skip empty names or header-like rows
            if not medicine_name or medicine_name.lower() in ['description', 'medicine name', 'name', 'item']:
                continue
            
            # Extract quantity from the qty column
            quantity = 0
            if len(row) > qty_col_idx and row[qty_col_idx] is not None:
                quantity = extract_quantity(row[qty_col_idx])
            
            if medicine_name:
                stock_item = StockItem(
                    medicine_name=medicine_name,
                    quantity=quantity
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
async def get_stock():
    """Get all stock items"""
    stock = await db.stock.find({}, {"_id": 0}).to_list(1000)
    return stock

@api_router.post("/stock", response_model=StockItem)
async def add_stock_item(item: StockItemCreate):
    """Manually add a stock item"""
    stock_item = StockItem(**item.model_dump())
    await db.stock.insert_one(stock_item.model_dump())
    return stock_item

@api_router.put("/stock/{item_id}")
async def update_stock_item(item_id: str, item: StockItemCreate):
    """Update stock item quantity"""
    result = await db.stock.update_one(
        {"id": item_id},
        {"$set": {"medicine_name": item.medicine_name, "quantity": item.quantity}}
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
    """Check availability of all patient medicines against stock"""
    patients = await db.patients.find({}, {"_id": 0}).to_list(1000)
    stock_items = await db.stock.find({}, {"_id": 0}).to_list(1000)
    
    # Create stock lookup dict
    stock_dict = {normalize_medicine_name(s["medicine_name"]): s for s in stock_items}
    
    availability = []
    
    for patient in patients:
        for med in patient.get("medicines", []):
            med_name = med.get("name", "")
            
            # Find matching stock item
            matched_stock = None
            for stock_name, stock_item in stock_dict.items():
                if medicine_matches(stock_name, med_name):
                    matched_stock = stock_item
                    break
            
            if matched_stock:
                qty = matched_stock.get("quantity", 0)
                if qty <= 0:
                    status = "out_of_stock"
                elif qty <= 10:
                    status = "low_stock"
                else:
                    status = "in_stock"
            else:
                status = "not_found"
                qty = 0
            
            availability.append({
                "patient_id": patient.get("id"),
                "patient_name": patient.get("name"),
                "medicine_name": med_name,
                "stock_quantity": qty,
                "status": status
            })
    
    return availability

@api_router.get("/stock/order-list", response_model=List[OrderItem])
async def get_order_list():
    """Get list of medicines that need to be ordered (out of stock or low stock)"""
    patients = await db.patients.find({}, {"_id": 0}).to_list(1000)
    stock_items = await db.stock.find({}, {"_id": 0}).to_list(1000)
    
    # Create stock lookup dict
    stock_dict = {normalize_medicine_name(s["medicine_name"]): s for s in stock_items}
    
    order_list = []
    
    for patient in patients:
        for med in patient.get("medicines", []):
            med_name = med.get("name", "")
            
            # Find matching stock item
            matched_stock = None
            for stock_name, stock_item in stock_dict.items():
                if medicine_matches(stock_name, med_name):
                    matched_stock = stock_item
                    break
            
            current_stock = matched_stock.get("quantity", 0) if matched_stock else 0
            
            # Add to order list if out of stock, low stock, or not in stock file
            if current_stock <= 10 or matched_stock is None:
                order_item = OrderItem(
                    medicine_name=med_name,
                    patient_name=patient.get("name", ""),
                    patient_phone=patient.get("phone", ""),
                    required_quantity=med.get("days", 30),  # Estimate based on days
                    current_stock=current_stock,
                    status="out_of_stock" if current_stock == 0 or matched_stock is None else "low_stock"
                )
                order_list.append(order_item)
    
    # Sort by status (out_of_stock first) then by medicine name
    order_list.sort(key=lambda x: (0 if x.status == "out_of_stock" else 1, x.medicine_name))
    
    return order_list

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
