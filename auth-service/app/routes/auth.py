from fastapi import APIRouter, Depends, HTTPException, Header
from redis import Redis
from sqlalchemy.orm import Session

from ..database import get_db
from ..dependencies import get_redis
from ..schemas import (
    RegisterRequest, LoginRequest, RefreshRequest,
    TokenResponse, LoginResponse, UserOut, ValidateResponse
)
from ..services.auth import (
    get_user_by_email, get_user_by_id, register_user,
    verify_password, create_access_token, create_refresh_token,
    decode_access_token
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse)
def register(body: RegisterRequest, db: Session = Depends(get_db), redis: Redis = Depends(get_redis)):
    if get_user_by_email(db, body.email):
        raise HTTPException(status_code=400, detail="Email already registered")
    user = register_user(db, body.email, body.password, body.name)
    access_token = create_access_token(user)
    refresh_token = create_refresh_token(user.id, redis)
    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/login", response_model=LoginResponse)
def login(body: LoginRequest, db: Session = Depends(get_db), redis: Redis = Depends(get_redis)):
    user = get_user_by_email(db, body.email)
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    access_token = create_access_token(user)
    refresh_token = create_refresh_token(user.id, redis)
    return LoginResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserOut.model_validate(user),
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh(body: RefreshRequest, db: Session = Depends(get_db), redis: Redis = Depends(get_redis)):
    user_id = redis.get(f"session:{body.refresh_token}")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")
    user = get_user_by_id(db, user_id.decode())
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    access_token = create_access_token(user)
    new_refresh = create_refresh_token(user.id, redis)
    redis.delete(f"session:{body.refresh_token}")
    return TokenResponse(access_token=access_token, refresh_token=new_refresh)


@router.post("/logout")
def logout(body: RefreshRequest, redis: Redis = Depends(get_redis)):
    redis.delete(f"session:{body.refresh_token}")
    return {"ok": True}


@router.get("/validate", response_model=ValidateResponse)
def validate(authorization: str = Header(...)):
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer token")
    token = authorization.removeprefix("Bearer ").strip()
    try:
        payload = decode_access_token(token)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")
    return ValidateResponse(
        user_id=payload["sub"],
        email=payload["email"],
        name=payload["name"],
    )
