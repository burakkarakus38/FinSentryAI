import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

# Fetch database URL from environment variables
DATABASE_URL = os.getenv(
    "DATABASE_URL", 
    "postgresql://finsentry_user:finsentry_secure_pass_2026@postgres:5432/finsentry_db"
)

# Create engine
engine = create_engine(DATABASE_URL)

# Create session maker
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Declarative base
Base = declarative_base()

# DB Dependency generator
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
