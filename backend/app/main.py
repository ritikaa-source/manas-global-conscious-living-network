from __future__ import annotations

import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

APP_DIR = Path(__file__).resolve().parent
DB_PATH = Path(os.getenv("MANAS_DB_PATH", str(APP_DIR.parent / "data" / "manas.db")))
DB_PATH.parent.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="MANAS API", version="0.1.0", description="A voice-first conscious living companion")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[x.strip() for x in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    language: str = "en"
    save_reflection: bool = False
    history: list[dict[str, str]] = Field(default_factory=list, max_length=12)


class SankalpRequest(BaseModel):
    thought: str = Field(min_length=1, max_length=2000)
    intention: str | None = Field(default=None, max_length=500)


class SevaRequest(BaseModel):
    sankalp: str = Field(min_length=1, max_length=500)
    category: str = "Everyday kindness"


class ReflectionRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    consent: bool


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with connect() as conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS reflections (
            id TEXT PRIMARY KEY, text TEXT NOT NULL, created_at TEXT NOT NULL
        )""")
        conn.execute("""CREATE TABLE IF NOT EXISTS sankalps (
            id TEXT PRIMARY KEY, original_thought TEXT NOT NULL, sankalp TEXT NOT NULL,
            created_at TEXT NOT NULL
        )""")
        conn.execute("""CREATE TABLE IF NOT EXISTS seva_actions (
            id TEXT PRIMARY KEY, sankalp TEXT NOT NULL, action TEXT NOT NULL,
            category TEXT NOT NULL, completed INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        )""")


@app.on_event("startup")
def startup() -> None:
    init_db()


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def build_sankalp(thought: str, intention: str | None = None) -> str:
    """Create a personal, elevated intention; use Groq when configured and a varied local fallback otherwise."""
    clean = " ".join(thought.strip().split())
    if intention and intention.strip():
        return intention.strip()

    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if api_key:
        try:
            response = httpx.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": os.getenv("GROQ_MODEL_ID", "openai/gpt-oss-120b"),
                    "messages": [
                        {"role": "system", "content": (
                            "You are MANAS, a compassionate conscious-living guide. Transform the user's exact concern "
                            "into one elevated, empowering first-person Sankalp. Preserve the meaning; do not dismiss "
                            "their feelings, moralise, diagnose, or make unrealistic promises. Use warm, simple language, "
                            "1-2 sentences, and avoid generic repeated slogans. Return only the Sankalp."
                        )},
                        {"role": "user", "content": clean},
                    ],
                    "temperature": 0.75,
                    "max_tokens": 110,
                },
                timeout=12.0,
            )
            response.raise_for_status()
            answer = response.json()["choices"][0]["message"]["content"].strip().strip('"“”')
            if answer and len(answer) <= 500:
                return answer
        except Exception:
            pass

    lower = clean.lower()
    if any(word in lower for word in ["angry", "anger", "frustrate", "irritate", "upset"]):
        return "I can acknowledge what I feel without allowing it to decide my response. I choose a pause, a wider perspective and words guided by dignity."
    if any(word in lower for word in ["worry", "worried", "anxious", "uncertain", "fear", "overthink"]):
        return "I do not need to solve everything at once. I welcome this moment with calm and take the next step with trust and clarity."
    if any(word in lower for word in ["lonely", "alone", "disconnected", "miss"]):
        return "I remain connected to my own inner worth. I open my heart to meaningful connection and take one gentle step towards it."
    if any(word in lower for word in ["fail", "failure", "mistake", "not good enough", "doubt"]):
        return "I see this moment as an opportunity to learn, not a definition of who I am. I move forward with courage, patience and self-respect."
    if any(word in lower for word in ["help", "support", "care", "kind", "someone"]):
        return "May my thoughts become a source of strength for someone. I choose to notice where care is needed and respond with sincere kindness."
    if any(word in lower for word in ["busy", "stress", "pressure", "tired", "overwhelm"]):
        return "I give myself permission to slow down and return to what matters most. One conscious step, taken with balance, is enough for this moment."
    alternatives = [
        "I choose to meet this moment with a clear mind and a generous heart. My next thought can guide one thoughtful action.",
        "I create space between what happens and how I respond. In that space, I choose understanding, courage and care.",
        "I turn my attention towards what I can contribute. Let my words carry respect and my actions reflect my values.",
        "I welcome a fresh perspective. I can respond to today's situation with steadiness, kindness and quiet confidence.",
    ]
    selector = sum(ord(char) for char in clean) % len(alternatives)
    return alternatives[selector]


def recommend_seva(sankalp: str, category: str = "Everyday kindness") -> str:
    text = sankalp.lower()
    if any(w in text for w in ["patience", "calm", "pause"]):
        return "Offer someone your full attention today. Listen without interrupting for five minutes."
    if any(w in text for w in ["connection", "support", "care", "kind"]):
        return "Send a sincere check-in message to someone and ask how you can support them."
    if any(w in text for w in ["clarity", "helpful step", "focus"]):
        return "Share one useful piece of knowledge or help someone complete a small task."
    if category.lower().startswith("community"):
        return "Choose one nearby community need and contribute one hour or a practical resource."
    if category.lower().startswith("environment"):
        return "Take one visible action: avoid a disposable item, care for a plant, or join a local clean-up."
    return "Do one small, specific act of kindness today—and keep it simple, voluntary and genuine."


def groq_chat(message: str, language: str, history: list[dict[str, str]] | None = None) -> str | None:
    """Optional OpenAI-compatible Groq call. No key means graceful demo mode."""
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        return None
    model = os.getenv("GROQ_MODEL_ID", "openai/gpt-oss-120b")
    system = (
        "You are MANAS, a calm, respectful reflection companion. Help people turn thoughts into "
        "constructive intentions and small voluntary acts of kindness. Be warm, concise, non-judgmental. "
        "Do not diagnose, provide therapy, claim to measure thoughts, or promise that thoughts cause world events. "
        "Do not pressure users to share or save private reflections. Reply in the user's requested language. "
        "Sound like a thoughtful person in a natural conversation, not a scripted chatbot. Acknowledge the specific latest message, "
        "vary sentence openings and structure, avoid stock phrases, and do not repeat previous responses. Ask at most one useful follow-up question. "
        "If someone describes immediate danger, encourage contacting local emergency services or a trusted person."
    )
    try:
        response = httpx.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}"},
            json={"model": model, "messages": ([{"role": "system", "content": system}] + [m for m in (history or []) if m.get("role") in {"user", "assistant"} and isinstance(m.get("content"), str)] + [{"role": "user", "content": f"Language: {language}\nMessage: {message}\nRespond naturally to this latest turn. Do not repeat earlier wording."}]), "temperature": 0.78, "max_tokens": 240},
            timeout=15.0,
        )
        response.raise_for_status()
        return response.json()["choices"][0]["message"]["content"].strip()
    except Exception:
        return None


def agent_reply(message: str, language: str, history: list[dict[str, str]] | None = None) -> tuple[str, str]:
    """Use the configured Groq chat model first; demo mode is explicit when no key is present."""
    answer = groq_chat(message, language, history)
    if answer:
        return answer, "groq"
    lower = message.lower()
    # A contextual demo fallback: acknowledge the actual topic and ask a relevant next question.
    if any(word in lower for word in ["angry", "anger", "frustrate", "irritate", "upset"]):
        reply = "I can hear how strongly this has affected you. You do not need to pretend the feeling is not there. What happened just before you felt this way, and what response would leave you feeling at peace with yourself?"
    elif any(word in lower for word in ["worry", "worried", "anxious", "fear", "uncertain", "future"]):
        reply = "It sounds as though the uncertainty is taking up a lot of space in your mind. We do not have to solve the whole future right now. Which part feels most uncertain at this moment?"
    elif any(word in lower for word in ["lonely", "alone", "disconnected", "miss"]):
        reply = "That can feel heavy, especially when you are carrying it quietly. I am glad you put it into words. Is it that you are missing a particular person, or wishing for a deeper sense of connection generally?"
    elif any(word in lower for word in ["work", "career", "job", "deadline", "busy", "pressure"]):
        reply = "It sounds like your responsibilities are asking for more energy than you have available right now. Let's make this smaller. What is the one thing that genuinely needs your attention first?"
    elif any(word in lower for word in ["thank", "grateful", "happy", "good news", "excited"]):
        reply = "I can hear the warmth in what you are sharing. It may be worth giving this moment your full attention instead of rushing past it. What are you most grateful for about it?"
    else:
        excerpt = message.strip().replace("\n", " ")[:150]
        reply = f"I want to understand this properly. You mentioned: “{excerpt}”. What feels most important about this for you right now? We can take it one step at a time."
    # Use recent conversational context to avoid restarting with the same style on every turn.
    if history and len(history) >= 2 and not any(q in lower for q in ["?", "what", "how", "why"]):
        reply += " And we can connect this with what you shared earlier, if that would be helpful."
    return reply, "demo"


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "manas-api",
        "ai_provider_configured": bool(os.getenv("GROQ_API_KEY", "").strip()),
        "ai_provider": "groq" if os.getenv("GROQ_API_KEY", "").strip() else "demo",
        "tts_provider": "elevenlabs" if os.getenv("ELEVENLABS_API_KEY", "").strip() else "browser-fallback",
        "groq_model": os.getenv("GROQ_MODEL_ID", "openai/gpt-oss-120b"),
    }


@app.post("/api/chat")
def chat(request: ChatRequest) -> dict[str, Any]:
    if not os.getenv("GROQ_API_KEY", "").strip():
        answer, mode = agent_reply(request.message, request.language, request.history)
    else:
        answer = groq_chat(request.message, request.language, request.history)
        if not answer:
            raise HTTPException(status_code=502, detail="Groq did not return a response. Check GROQ_API_KEY, GROQ_MODEL_ID and your Groq account limits.")
        mode = "groq"
    if request.save_reflection:
        with connect() as conn:
            conn.execute("INSERT INTO reflections(id, text, created_at) VALUES (?, ?, ?)", (str(uuid.uuid4()), request.message, now_iso()))
    return {"reply": answer, "mode": mode, "voice_ready": True}


@app.post("/api/tts")
async def text_to_speech(payload: dict[str, str]) -> Response:
    """Generate natural speech server-side; the API key never reaches the browser."""
    text = (payload.get("text") or "").strip()
    if not text or len(text) > 4000:
        raise HTTPException(status_code=400, detail="Speech text must contain between 1 and 4000 characters.")
    api_key = os.getenv("ELEVENLABS_API_KEY", "").strip()
    voice_id = os.getenv("ELEVENLABS_VOICE_ID", "21m00Tcm4TlvDq8ikWAM").strip()
    if not api_key:
        return Response(status_code=204, headers={"Cache-Control": "no-store"})
    model_id = os.getenv("ELEVENLABS_MODEL_ID", "eleven_flash_v2_5")
    try:
        async with httpx.AsyncClient(timeout=35.0) as client:
            upstream = await client.post(
                f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/stream?output_format=mp3_44100_128",
                headers={"xi-api-key": api_key, "Content-Type": "application/json"},
                json={
                    "text": text,
                    "model_id": model_id,
                    "voice_settings": {
                        "stability": float(os.getenv("ELEVENLABS_STABILITY", "0.48")),
                        "similarity_boost": float(os.getenv("ELEVENLABS_SIMILARITY", "0.82")),
                        "style": float(os.getenv("ELEVENLABS_STYLE", "0.20")),
                        "use_speaker_boost": True,
                        "speed": float(os.getenv("ELEVENLABS_SPEED", "0.94")),
                    },
                },
            )
        if upstream.status_code >= 400:
            detail = "Neural voice provider rejected the request. Check the voice ID, model and ElevenLabs account quota."
            raise HTTPException(status_code=502, detail=detail)
        return Response(content=upstream.content, media_type="audio/mpeg", headers={"Cache-Control": "no-store"})
    except httpx.TimeoutException as exc:
        raise HTTPException(status_code=504, detail="Neural voice generation timed out. Please try again.") from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Could not reach the neural voice provider.") from exc


@app.post("/api/sankalp")
def create_sankalp(request: SankalpRequest) -> dict[str, str]:
    sankalp = build_sankalp(request.thought, request.intention)
    item_id = str(uuid.uuid4())
    with connect() as conn:
        conn.execute("INSERT INTO sankalps(id, original_thought, sankalp, created_at) VALUES (?, ?, ?, ?)", (item_id, request.thought, sankalp, now_iso()))
    return {"id": item_id, "sankalp": sankalp}


@app.post("/api/seva")
def create_seva(request: SevaRequest) -> dict[str, str]:
    action = recommend_seva(request.sankalp, request.category)
    item_id = str(uuid.uuid4())
    with connect() as conn:
        conn.execute("INSERT INTO seva_actions(id, sankalp, action, category, created_at) VALUES (?, ?, ?, ?, ?)", (item_id, request.sankalp, action, request.category, now_iso()))
    return {"id": item_id, "action": action, "status": "suggested"}


@app.get("/api/seva")
def list_seva() -> list[dict[str, Any]]:
    with connect() as conn:
        rows = conn.execute("SELECT id, sankalp, action, category, completed, created_at FROM seva_actions ORDER BY created_at DESC LIMIT 30").fetchall()
    return [dict(row) for row in rows]


@app.post("/api/seva/{action_id}/complete")
def complete_seva(action_id: str) -> dict[str, str]:
    with connect() as conn:
        cur = conn.execute("UPDATE seva_actions SET completed=1 WHERE id=?", (action_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Action not found")
    return {"status": "completed"}


@app.get("/api/clock")
def global_clock() -> dict[str, Any]:
    # Illustrative UI data only. Never represent these values as live global participation.
    return {
        "label": "Global moment of goodwill",
        "next_moment_utc": "18:00",
        "duration_minutes": 2,
        "participation_count": None,
        "display_note": "A shared invitation—not a live measurement of thoughts or participation.",
        "suggested_intention": "May I contribute patience, respect and goodwill in my next interaction."
    }


@app.post("/api/reflections")
def save_reflection(request: ReflectionRequest) -> dict[str, str]:
    if not request.consent:
        raise HTTPException(status_code=400, detail="Explicit consent is required to save a reflection")
    item_id = str(uuid.uuid4())
    with connect() as conn:
        conn.execute("INSERT INTO reflections(id, text, created_at) VALUES (?, ?, ?)", (item_id, request.text, now_iso()))
    return {"id": item_id, "status": "saved"}


@app.get("/api/reflections")
def list_reflections() -> list[dict[str, str]]:
    with connect() as conn:
        rows = conn.execute("SELECT id, text, created_at FROM reflections ORDER BY created_at DESC LIMIT 50").fetchall()
    return [dict(row) for row in rows]


@app.delete("/api/reflections/{reflection_id}")
def delete_reflection(reflection_id: str) -> dict[str, str]:
    with connect() as conn:
        cur = conn.execute("DELETE FROM reflections WHERE id=?", (reflection_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Reflection not found")
    return {"status": "deleted"}
