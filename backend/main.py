from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from typing import Annotated, List, Optional
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from database import SessionLocal, engine
import models
from fastapi.middleware.cors import CORSMiddleware
from jose import JWTError, jwt
from datetime import datetime, timedelta
import secrets

# Настройка JWT
SECRET_KEY = secrets.token_urlsafe(32)
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

app = FastAPI()

origins = [
    "http://localhost:3001",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

security = HTTPBearer()

# Модели Pydantic
class UserBase(BaseModel):
    email: EmailStr
    role: str = "user"

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class UserResponse(UserBase):
    id: int
    is_active: bool

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str


class ParkingSpotBase(BaseModel):
    number: str
    status: str
    row: str

class ParkingSpotModel(ParkingSpotBase):
    id: int

    class Config:
        from_attributes = True

# Зависимости
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

db_dependency = Annotated[Session, Depends(get_db)]

# Функция для работы с JWT
def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15) 
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM) 
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise HTTPException(status_code=401, detail="Invalid authentification credentials")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid authentification credentials")
    
    user = db.query(models.User).filter(models.User.email == email).first()
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user

# Создаем таблицы и начальные данные
models.Base.metadata.create_all(bind=engine)

def init_data():
    db = SessionLocal()
    try:
        # Создаем тестового админа
        existing_admin = db.query(models.User).filter(models.User.email == "admin@easypark.com").first()
        if not existing_admin:
            hashed_password, salt = models.User.get_password_hash("admin123")
            admin_user = models.User(
                email="admin@easypark.com",
                hashed_password=hashed_password,
                salt=salt,
                role="admin"
            )
            db.add(admin_user)
        
        # Создаем тестовые парковочные места
        existing_spots = db.query(models.ParkingSpot).count()
        if existing_spots == 0:
            spots_data = [
                {"number": "A1", "status": "free", "row": "A"},
                {"number": "A2", "status": "occupied", "row": "A"},
                {"number": "B1", "status": "free", "row": "B"},
                {"number": "B2", "status": "free", "row": "B"},
                {"number": "C1", "status": "occupied", "row": "C"},
            ]
            for spot_data in spots_data:
                db_spot = models.ParkingSpot(**spot_data)
                db.add(db_spot)
        
        db.commit()
        print("Initial data created!")
    finally:
        db.close()

init_data()

# API endpoints для аунтификации
@app.post("/register", response_model=UserResponse)
async def register(user: UserCreate, db: db_dependency):
    # Простая валидация email
    if "@" not in user.email or "." not in user.email:
        raise HTTPException(status_code=400, detail="Invalid email format")
    
    # Проверяем, существует ли пользователь
    db_user = db.query(models.User).filter(models.User.email == user.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Создаем пользователя
    hashed_password, salt = models.User.get_password_hash(user.password)
    db_user = models.User(
        email=user.email,
        hashed_password=hashed_password,
        salt=salt,
        role=user.role
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

@app.post("/login", response_model=Token)
async def login(user: UserLogin, db: db_dependency):
    # Проверяем пользователя
    db_user = db.query(models.User).filter(models.User.email == user.email).first()
    if not db_user or not db_user.verify_password(user.password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Создаем токен
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": db_user.email}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}

@app.get("/users/me", response_model=UserResponse)
async def read_users_me(current_user: models.User = Depends(get_current_user)):
    return current_user

# Существующие endpoints для парковки (теперь защищенные)
@app.post("/parking-spots/", response_model=ParkingSpotModel)
async def create_parking_spot(spot: ParkingSpotBase, db: db_dependency, current_user: models.User = Depends(get_current_user)):
    db_spot = models.ParkingSpot(**spot.dict())
    db.add(db_spot)
    db.commit()
    db.refresh(db_spot)
    return db_spot

@app.get("/parking-spots/", response_model=List[ParkingSpotModel])
async def read_parking_spots(db: db_dependency, skip: int = 0, limit: int = 100):
    spots = db.query(models.ParkingSpot).offset(skip).limit(limit).all()
    return spots

@app.put("/parking-spots/{spot_id}", response_model=ParkingSpotModel)
async def update_parking_spot(spot_id: int, spot: ParkingSpotBase, db: db_dependency, current_user: models.User = Depends(get_current_user)):
    db_spot = db.query(models.ParkingSpot).filter(models.ParkingSpot.id == spot_id).first()
    if db_spot is None:
        raise HTTPException(status_code=404, detail="Spot not found")
    db_spot.number = spot.number
    db_spot.status = spot.status
    db_spot.row = spot.row
    db.commit()
    db.refresh(db_spot)
    return db_spot

@app.get("/")
async def root():
    return {"message": "EasyPark API is running!"}