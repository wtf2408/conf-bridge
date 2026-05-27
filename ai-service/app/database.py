from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from .config import settings

engine = create_engine(settings.database_url)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    with engine.connect() as conn:
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS ai_summaries (
                id UUID PRIMARY KEY,
                conference_id UUID NOT NULL UNIQUE,
                transcript TEXT,
                summary TEXT,
                decisions JSONB,
                action_items JSONB,
                key_numbers JSONB,
                created_at TIMESTAMP DEFAULT NOW()
            )
        """))
        conn.commit()
