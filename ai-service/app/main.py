import os
import uuid
import json
from fastapi import FastAPI, BackgroundTasks, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import text

from .config import settings
from .database import get_db, init_db
from .minio_client import download_recording, upload_recording, delete_recording
from .whisper_client import transcribe
from .llm_client import analyze_transcript

app = FastAPI(title="AI Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    try:
        init_db()
    except Exception as e:
        print(f"DB init warning: {e}")


class ProcessRequest(BaseModel):
    conference_id: str


@app.post("/ai/recording/{conference_id}")
async def receive_recording(conference_id: str, request: Request):
    data = await request.body()
    if not data:
        raise HTTPException(status_code=400, detail="Empty body")
    upload_recording(conference_id, data)
    return {"ok": True}


@app.post("/ai/process")
async def process(body: ProcessRequest, background_tasks: BackgroundTasks):
    background_tasks.add_task(run_pipeline, body.conference_id)
    return {"ok": True, "status": "processing"}


@app.get("/ai/summary/{conference_id}")
def get_summary(conference_id: str):
    db = next(get_db())
    row = db.execute(
        text("SELECT * FROM ai_summaries WHERE conference_id = :cid"),
        {"cid": conference_id},
    ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Summary not found")
    return dict(row._mapping)


@app.get("/health")
def health():
    return {"status": "ok"}


async def run_pipeline(conference_id: str):
    print(f"[ai] starting pipeline for {conference_id}")
    audio_path = None
    try:
        # 1. Download audio
        audio_path = download_recording(conference_id)
        print(f"[ai] downloaded audio to {audio_path}")

        # 2. Transcribe
        transcript = transcribe(audio_path)
        print(f"[ai] transcript length: {len(transcript)}")

        # 3. Analyze
        analysis = await analyze_transcript(transcript)
        print(f"[ai] analysis done")

        # 4. Save to DB
        db = next(get_db())
        summary_id = str(uuid.uuid4())
        db.execute(
            text("""
                INSERT INTO ai_summaries
                    (id, conference_id, transcript, summary, decisions, action_items, key_numbers)
                VALUES
                    (:id, :cid, :transcript, :summary, :decisions, :action_items, :key_numbers)
                ON CONFLICT (conference_id) DO UPDATE SET
                    transcript = EXCLUDED.transcript,
                    summary = EXCLUDED.summary,
                    decisions = EXCLUDED.decisions,
                    action_items = EXCLUDED.action_items,
                    key_numbers = EXCLUDED.key_numbers,
                    created_at = NOW()
            """),
            {
                "id": summary_id,
                "cid": conference_id,
                "transcript": transcript,
                "summary": analysis.get("summary", ""),
                "decisions": json.dumps(analysis.get("decisions", []), ensure_ascii=False),
                "action_items": json.dumps(analysis.get("action_items", []), ensure_ascii=False),
                "key_numbers": json.dumps(analysis.get("key_numbers", []), ensure_ascii=False),
            },
        )
        db.commit()
        print(f"[ai] summary saved for {conference_id}")

        # 5. Cleanup MinIO
        delete_recording(conference_id)

    except Exception as e:
        print(f"[ai] pipeline error for {conference_id}: {e}")
    finally:
        if audio_path and os.path.exists(audio_path):
            os.unlink(audio_path)
