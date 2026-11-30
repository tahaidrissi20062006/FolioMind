from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field
from app.core.database import get_db_connection
from app.core.limiter import limiter
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


@router.post("/register", status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
def register_user(request: Request, req: RegisterRequest):
    normalized_email = req.email.strip().lower()
    clean_name = req.full_name.strip()

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) AS cnt FROM users;")
            existing_users_count = cur.fetchone()["cnt"]

            cur.execute(
                "SELECT id FROM users WHERE email = %s;",
                (normalized_email,),
            )
            if cur.fetchone():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="An account with this email already exists.",
                )

            pwd_hash = hash_password(req.password)
            cur.execute(
                """
                INSERT INTO users (full_name, email, password_hash)
                VALUES (%s, %s, %s)
                RETURNING id, full_name, email, created_at;
                """,
                (clean_name, normalized_email, pwd_hash),
            )
            user = cur.fetchone()
            user_id = str(user["id"])

            # Claim pre-auth legacy documents/messages for the very first registered account
            if existing_users_count == 0:
                cur.execute(
                    "UPDATE documents SET user_id = %s::uuid WHERE user_id IS NULL;",
                    (user_id,),
                )
                cur.execute(
                    "UPDATE chat_messages SET user_id = %s::uuid WHERE user_id IS NULL;",
                    (user_id,),
                )
        conn.commit()

    token = create_access_token(user_id=user_id, email=user["email"])

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user_id,
            "full_name": user["full_name"],
            "email": user["email"],
            "created_at": user["created_at"].isoformat(),
        },
    }


@router.post("/login")
@limiter.limit("15/minute")
def login_user(request: Request, req: LoginRequest):
    normalized_email = req.email.strip().lower()

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, full_name, email, password_hash, is_active, created_at
                FROM users
                WHERE email = %s;
                """,
                (normalized_email,),
            )
            user = cur.fetchone()

    if not user or not verify_password(req.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        )

    if not user["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is disabled.",
        )

    user_id = str(user["id"])
    token = create_access_token(user_id=user_id, email=user["email"])

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user_id,
            "full_name": user["full_name"],
            "email": user["email"],
            "created_at": user["created_at"].isoformat(),
        },
    }


@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):
    return current_user