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
    medicine_name: str
    quantity: int
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class StockItemCreate(BaseModel):
    medicine_name: str
    quantity: int

class OrderItem(BaseModel):
    medicine_name: str
    patient_name: str
    patient_phone: str
    required_quantity: int
    current_stock: int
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
