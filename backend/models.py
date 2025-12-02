from database import Base
from sqlalchemy import Column, Integer, String, Boolean
import hashlib
import secrets

class ParkingSpot(Base):
    __tablename__ = 'parkingspots'

    id = Column(Integer, primary_key=True, index=True)
    number = Column(String)
    status = Column(String)  # 'free' или 'occupied'
    row = Column(String)
    occupied_by = Column(String, nullable=True)

class User(Base):
    __tablename__ = 'users'

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    salt = Column(String)
    role = Column(String, default="user")
    is_active = Column(Boolean, default=True)

    def verify_password(self, password: str):
        password_hash = hashlib.sha256((password + self.salt).encode()).hexdigest()
        return password_hash == self.hashed_password

    @staticmethod
    def get_password_hash(password: str):
        salt = secrets.token_hex(16)
        password_hash = hashlib.sha256((password + salt).encode()).hexdigest()
        return password_hash, salt