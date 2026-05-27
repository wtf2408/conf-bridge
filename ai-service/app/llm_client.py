import json
import time
import uuid
import httpx
from .config import settings

SYSTEM_PROMPT = "Ты — ассистент для протоколирования деловых встреч. Отвечай строго в JSON."

USER_PROMPT_TEMPLATE = """Проанализируй транскрипт встречи и верни JSON:
{{
  "summary": "краткое резюме 3-5 предложений",
  "decisions": ["список принятых решений"],
  "action_items": [
    {{"task": "...", "assignee": "...", "deadline": "..."}}
  ],
  "key_numbers": ["важные цифры и даты"]
}}
Транскрипт: {transcript}"""

# Кэш токена: { "token": str, "expires_at": float (unix timestamp) }
_token_cache: dict = {}


async def _get_access_token() -> str:
    now = time.time()
    if _token_cache.get("token") and _token_cache.get("expires_at", 0) > now + 60:
        return _token_cache["token"]

    async with httpx.AsyncClient(timeout=30, verify=False) as client:
        resp = await client.post(
            "https://ngw.devices.sberbank.ru:9443/api/v2/oauth",
            headers={
                "Authorization": f"Basic {settings.gigachat_auth_key}",
                "RqUID": str(uuid.uuid4()),
                "Content-Type": "application/x-www-form-urlencoded",
            },
            data={"scope": "GIGACHAT_API_PERS"},
        )
        resp.raise_for_status()
        data = resp.json()

    _token_cache["token"] = data["access_token"]
    # expires_at приходит в миллисекундах
    _token_cache["expires_at"] = data["expires_at"] / 1000

    return _token_cache["token"]


async def analyze_transcript(transcript: str) -> dict:
    token = await _get_access_token()
    prompt = USER_PROMPT_TEMPLATE.format(transcript=transcript)

    async with httpx.AsyncClient(timeout=120, verify=False) as client:
        resp = await client.post(
            "https://gigachat.devices.sberbank.ru/api/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            json={
                "model": "GigaChat",
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": prompt},
                ],
            },
        )
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]

    return _parse_json(content)


def _parse_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        lines = text.split("\n")
        text = "\n".join(lines[1:-1] if lines[-1] == "```" else lines[1:])
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return {
            "summary": text,
            "decisions": [],
            "action_items": [],
            "key_numbers": [],
        }
