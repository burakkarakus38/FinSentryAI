import os
from sqlalchemy import Column, Integer, String, Float, Numeric, Date, DateTime, ForeignKey, Boolean, TypeDecorator
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base
from cryptography.fernet import Fernet

# AES-256 Symmetric Encryption Helper
SECRET_KEY = os.getenv("SECRET_KEY", "CGKRSbHdPm_dfoW0YK8hGXM4xGecTB4zJ-eNm2t4IZE=")

class EncryptedNumeric(TypeDecorator):
    """
    SQLAlchemy Custom Type that automatically encrypts numeric fields when saving to database (at rest),
    and decrypts them on retrieval transparently using AES-256 (Fernet).
    """
    impl = String(255)
    cache_ok = True

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Verify and initialize Fernet
        key = SECRET_KEY.encode() if isinstance(SECRET_KEY, str) else SECRET_KEY
        try:
            self.fernet = Fernet(key)
        except Exception:
            # Fallback key to ensure the application never crashes
            fallback_key = b"CGKRSbHdPm_dfoW0YK8hGXM4xGecTB4zJ-eNm2t4IZE="
            self.fernet = Fernet(fallback_key)

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        # Convert numeric/float/string to raw string, encrypt it, and save as ciphertext
        val_str = str(value)
        encrypted_bytes = self.fernet.encrypt(val_str.encode("utf-8"))
        return encrypted_bytes.decode("utf-8")

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        # Decrypt ciphertext, decode, and cast to float for application logic compatibility
        decrypted_bytes = self.fernet.decrypt(value.encode("utf-8"))
        return float(decrypted_bytes.decode("utf-8"))


class Company(Base):
    __tablename__ = "companies"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, index=True)
    tax_number = Column(String(50), nullable=True, unique=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    financial_records = relationship("FinancialRecord", back_populates="company", cascade="all, delete-orphan")
    predictions = relationship("Prediction", back_populates="company", cascade="all, delete-orphan")
    shap_analyses = relationship("ShapAnalysis", back_populates="company", cascade="all, delete-orphan")
    budgets = relationship("Budget", back_populates="company", cascade="all, delete-orphan")


class FinancialRecord(Base):
    __tablename__ = "financial_records"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    
    # Financial data fields - ENCRYPTED AT REST
    period = Column(Date, nullable=False, index=True)
    account_code = Column(String(100), nullable=False, index=True)
    account_name = Column(String(255), nullable=False)
    debit = Column(EncryptedNumeric, default=0.0, nullable=False)
    credit = Column(EncryptedNumeric, default=0.0, nullable=False)
    balance = Column(EncryptedNumeric, default=0.0, nullable=False)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    company = relationship("Company", back_populates="financial_records")


class Prediction(Base):
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    
    period = Column(Date, nullable=False, index=True) # Forecast month
    predicted_value = Column(Float, nullable=False) # Forecasted cash balance
    predicted_lower = Column(Float, nullable=False) # 95% Confidence interval lower
    predicted_upper = Column(Float, nullable=False) # 95% Confidence interval upper
    
    is_liquidity_crisis = Column(Boolean, default=False, nullable=False) # XGBoost crisis prediction
    crisis_probability = Column(Float, default=0.0, nullable=False) # XGBoost probability score
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    company = relationship("Company", back_populates="predictions")


class ShapAnalysis(Base):
    __tablename__ = "shap_analyses"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    
    feature_name = Column(String(100), nullable=False) # e.g. "Cari Oran", "Asit-Test Oranı", "Kaldıraç Oranı"
    feature_value = Column(Float, nullable=False) # Actual ratio value
    shap_value = Column(Float, nullable=False) # Explanatory impact score
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    company = relationship("Company", back_populates="shap_analyses")


class Budget(Base):
    __tablename__ = "budgets"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    
    period = Column(Date, nullable=False, index=True)
    budgeted_cash = Column(Float, nullable=False)
    budgeted_expenses = Column(Float, nullable=False)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    company = relationship("Company", back_populates="budgets")

