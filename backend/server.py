from fastapi import FastAPI, HTTPException, Depends, status, BackgroundTasks
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
from typing import Optional, List, Dict, Any
from datetime import datetime, timedelta
import os
import jwt
import bcrypt
import uuid
from motor.motor_asyncio import AsyncIOMotorClient
import asyncio
from contextlib import asynccontextmanager

# Database setup
MONGO_URL = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
DATABASE_NAME = "appointment_booking"

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'your-secret-key-change-in-production')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# Global database client
db_client = None
database = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    global db_client, database
    db_client = AsyncIOMotorClient(MONGO_URL)
    database = db_client[DATABASE_NAME]
    
    # Create indexes
    await create_indexes()
    
    # Insert default data
    await insert_default_data()
    
    yield
    
    # Shutdown
    if db_client:
        db_client.close()

app = FastAPI(lifespan=lifespan)

# CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Security
security = HTTPBearer()

# Pydantic Models
class UserRegister(BaseModel):
    name: str
    email: EmailStr
    password: str
    phone: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(BaseModel):
    id: str
    name: str
    email: str
    phone: Optional[str] = None
    role: str = "customer"
    created_at: datetime

class Category(BaseModel):
    id: str
    name: str
    description: str
    icon: str
    color_theme: str
    active: bool = True

class Service(BaseModel):
    id: str
    category_id: str
    name: str
    description: str
    duration: int  # in minutes
    price: float
    provider_name: str
    requirements: Optional[str] = None
    active: bool = True

class ServiceCreate(BaseModel):
    category_id: str
    name: str
    description: str
    duration: int
    price: float
    provider_name: str
    requirements: Optional[str] = None

class AppointmentCreate(BaseModel):
    service_id: str
    appointment_date: str  # YYYY-MM-DD
    start_time: str  # HH:MM
    notes: Optional[str] = None
    client_info: Optional[Dict[str, Any]] = None

class Appointment(BaseModel):
    id: str
    user_id: str
    service_id: str
    appointment_date: str
    start_time: str
    end_time: str
    status: str = "confirmed"
    notes: Optional[str] = None
    client_info: Optional[Dict[str, Any]] = None
    created_at: datetime

# Database functions
async def create_indexes():
    """Create database indexes for better performance"""
    await database.users.create_index("email", unique=True)
    await database.appointments.create_index([("appointment_date", 1), ("start_time", 1)])
    await database.appointments.create_index("user_id")
    await database.services.create_index("category_id")

async def insert_default_data():
    """Insert default categories and services"""
    # Check if categories already exist
    existing_categories = await database.categories.count_documents({})
    if existing_categories > 0:
        return
    
    # Default categories
    categories = [
        {
            "id": str(uuid.uuid4()),
            "name": "Healthcare",
            "description": "Medical appointments and consultations",
            "icon": "heart-pulse",
            "color_theme": "blue",
            "active": True
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Business Services",
            "description": "Professional consultations and meetings",
            "icon": "briefcase",
            "color_theme": "green",
            "active": True
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Beauty & Wellness",
            "description": "Salon, spa and wellness services",
            "icon": "sparkles",
            "color_theme": "purple",
            "active": True
        }
    ]
    
    await database.categories.insert_many(categories)
    
    # Default services
    services = []
    healthcare_id = categories[0]["id"]
    business_id = categories[1]["id"] 
    beauty_id = categories[2]["id"]
    
    services.extend([
        # Healthcare services
        {
            "id": str(uuid.uuid4()),
            "category_id": healthcare_id,
            "name": "General Consultation",
            "description": "General medical consultation and checkup",
            "duration": 30,
            "price": 100.00,
            "provider_name": "Dr. Smith",
            "requirements": "Please bring your medical history",
            "active": True
        },
        {
            "id": str(uuid.uuid4()),
            "category_id": healthcare_id,
            "name": "Dental Checkup",
            "description": "Routine dental examination and cleaning",
            "duration": 45,
            "price": 150.00,
            "provider_name": "Dr. Johnson",
            "requirements": None,
            "active": True
        },
        # Business services
        {
            "id": str(uuid.uuid4()),
            "category_id": business_id,
            "name": "Business Consultation",
            "description": "Strategic business planning and advice",
            "duration": 60,
            "price": 200.00,
            "provider_name": "John Davis",
            "requirements": "Please prepare your business questions",
            "active": True
        },
        {
            "id": str(uuid.uuid4()),
            "category_id": business_id,
            "name": "Legal Consultation",
            "description": "Legal advice and document review",
            "duration": 90,
            "price": 300.00,
            "provider_name": "Sarah Wilson",
            "requirements": "Bring relevant documents",
            "active": True
        },
        # Beauty services
        {
            "id": str(uuid.uuid4()),
            "category_id": beauty_id,
            "name": "Hair Cut & Style",
            "description": "Professional haircut and styling",
            "duration": 60,
            "price": 80.00,
            "provider_name": "Maria Garcia",
            "requirements": None,
            "active": True
        },
        {
            "id": str(uuid.uuid4()),
            "category_id": beauty_id,
            "name": "Facial Treatment",
            "description": "Deep cleansing facial treatment",
            "duration": 75,
            "price": 120.00,
            "provider_name": "Emma Brown",
            "requirements": "No makeup on treatment day",
            "active": True
        }
    ])
    
    await database.services.insert_many(services)

# Helper functions
def hash_password(password: str) -> str:
    """Hash password using bcrypt"""
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    """Verify password against hash"""
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_jwt_token(user_id: str, email: str) -> str:
    """Create JWT token for user"""
    payload = {
        "user_id": user_id,
        "email": email,
        "exp": datetime.utcnow() + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Get current user from JWT token"""
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await database.users.find_one({"id": user_id})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

# Routes
@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow()}

@app.post("/api/auth/register")
async def register(user_data: UserRegister):
    # Check if user already exists
    existing_user = await database.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create new user
    user_id = str(uuid.uuid4())
    hashed_password = hash_password(user_data.password)
    
    user = {
        "id": user_id,
        "name": user_data.name,
        "email": user_data.email,
        "phone": user_data.phone,
        "password": hashed_password,
        "role": "customer",
        "created_at": datetime.utcnow()
    }
    
    await database.users.insert_one(user)
    
    # Create token
    token = create_jwt_token(user_id, user_data.email)
    
    return {
        "token": token,
        "user": {
            "id": user_id,
            "name": user_data.name,
            "email": user_data.email,
            "phone": user_data.phone,
            "role": "customer"
        }
    }

@app.post("/api/auth/login")
async def login(credentials: UserLogin):
    # Find user
    user = await database.users.find_one({"email": credentials.email})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Create token
    token = create_jwt_token(user["id"], user["email"])
    
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "phone": user.get("phone"),
            "role": user["role"]
        }
    }

@app.get("/api/categories")
async def get_categories():
    categories = await database.categories.find({"active": True}).to_list(None)
    return [
        {
            "id": cat["id"],
            "name": cat["name"],
            "description": cat["description"],
            "icon": cat["icon"],
            "color_theme": cat["color_theme"]
        }
        for cat in categories
    ]

@app.get("/api/services")
async def get_services(category_id: Optional[str] = None):
    query = {"active": True}
    if category_id:
        query["category_id"] = category_id
    
    services = await database.services.find(query).to_list(None)
    return [
        {
            "id": service["id"],
            "category_id": service["category_id"],
            "name": service["name"],
            "description": service["description"],
            "duration": service["duration"],
            "price": service["price"],
            "provider_name": service["provider_name"],
            "requirements": service.get("requirements")
        }
        for service in services
    ]

@app.get("/api/services/{service_id}")
async def get_service(service_id: str):
    service = await database.services.find_one({"id": service_id, "active": True})
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")
    
    return {
        "id": service["id"],
        "category_id": service["category_id"],
        "name": service["name"],
        "description": service["description"],
        "duration": service["duration"],
        "price": service["price"],
        "provider_name": service["provider_name"],
        "requirements": service.get("requirements")
    }

@app.get("/api/appointments/availability/{service_id}")
async def get_availability(service_id: str, date: str):
    """Get available time slots for a service on a specific date"""
    # Get service to know duration
    service = await database.services.find_one({"id": service_id, "active": True})
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")
    
    # Get existing appointments for the date
    existing_appointments = await database.appointments.find({
        "appointment_date": date,
        "status": {"$in": ["confirmed", "pending"]}
    }).to_list(None)
    
    # Generate time slots (9 AM to 5 PM, 30-minute intervals)
    available_slots = []
    start_hour = 9
    end_hour = 17
    
    for hour in range(start_hour, end_hour):
        for minute in [0, 30]:
            slot_time = f"{hour:02d}:{minute:02d}"
            
            # Check if slot is available
            slot_taken = False
            for appointment in existing_appointments:
                if appointment["start_time"] <= slot_time < appointment["end_time"]:
                    slot_taken = True
                    break
            
            if not slot_taken:
                available_slots.append(slot_time)
    
    return {"available_slots": available_slots}

@app.post("/api/appointments")
async def create_appointment(appointment_data: AppointmentCreate, current_user = Depends(get_current_user)):
    # Get service details
    service = await database.services.find_one({"id": appointment_data.service_id, "active": True})
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")
    
    # Calculate end time
    start_time = datetime.strptime(appointment_data.start_time, "%H:%M")
    end_time = start_time + timedelta(minutes=service["duration"])
    end_time_str = end_time.strftime("%H:%M")
    
    # Check availability
    existing_appointment = await database.appointments.find_one({
        "appointment_date": appointment_data.appointment_date,
        "start_time": {"$lte": appointment_data.start_time},
        "end_time": {"$gt": appointment_data.start_time},
        "status": {"$in": ["confirmed", "pending"]}
    })
    
    if existing_appointment:
        raise HTTPException(status_code=400, detail="Time slot not available")
    
    # Create appointment
    appointment_id = str(uuid.uuid4())
    appointment = {
        "id": appointment_id,
        "user_id": current_user["id"],
        "service_id": appointment_data.service_id,
        "appointment_date": appointment_data.appointment_date,
        "start_time": appointment_data.start_time,
        "end_time": end_time_str,
        "status": "confirmed",
        "notes": appointment_data.notes,
        "client_info": appointment_data.client_info,
        "created_at": datetime.utcnow()
    }
    
    await database.appointments.insert_one(appointment)
    
    return {
        "id": appointment_id,
        "message": "Appointment booked successfully",
        "appointment": {
            "id": appointment_id,
            "service_name": service["name"],
            "provider_name": service["provider_name"],
            "date": appointment_data.appointment_date,
            "time": f"{appointment_data.start_time} - {end_time_str}",
            "status": "confirmed"
        }
    }

@app.get("/api/appointments")
async def get_user_appointments(current_user = Depends(get_current_user)):
    appointments = await database.appointments.find({"user_id": current_user["id"]}).sort("appointment_date", -1).to_list(None)
    
    result = []
    for appointment in appointments:
        # Get service details
        service = await database.services.find_one({"id": appointment["service_id"]})
        
        result.append({
            "id": appointment["id"],
            "service_name": service["name"] if service else "Unknown Service",
            "provider_name": service["provider_name"] if service else "Unknown Provider",
            "date": appointment["appointment_date"],
            "start_time": appointment["start_time"],
            "end_time": appointment["end_time"],
            "status": appointment["status"],
            "notes": appointment.get("notes"),
            "created_at": appointment["created_at"]
        })
    
    return result

@app.put("/api/appointments/{appointment_id}/cancel")
async def cancel_appointment(appointment_id: str, current_user = Depends(get_current_user)):
    appointment = await database.appointments.find_one({
        "id": appointment_id,
        "user_id": current_user["id"]
    })
    
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")
    
    if appointment["status"] == "cancelled":
        raise HTTPException(status_code=400, detail="Appointment already cancelled")
    
    await database.appointments.update_one(
        {"id": appointment_id},
        {"$set": {"status": "cancelled"}}
    )
    
    return {"message": "Appointment cancelled successfully"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)