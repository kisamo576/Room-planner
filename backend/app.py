import hashlib
import hmac
import json
import os
import secrets
from typing import Any

import psycopg
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
from psycopg.rows import dict_row

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:postgres@localhost:5432/flat_planner",
)

app = FastAPI(title="Flat Planner API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_conn():
    return psycopg.connect(DATABASE_URL, row_factory=dict_row)


def hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"{salt}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, hex_hash = stored.split("$", 1)
    except ValueError:
        return False
    candidate = hash_password(password, salt).split("$", 1)[1]
    return hmac.compare_digest(candidate, hex_hash)


def init_db() -> None:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id SERIAL PRIMARY KEY,
                    email TEXT UNIQUE NOT NULL,
                    password_hash TEXT NOT NULL,
                    created_at TIMESTAMPTZ DEFAULT NOW()
                );
                CREATE TABLE IF NOT EXISTS sessions (
                    token TEXT PRIMARY KEY,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    created_at TIMESTAMPTZ DEFAULT NOW()
                );
                CREATE TABLE IF NOT EXISTS projects (
                    id SERIAL PRIMARY KEY,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    name TEXT NOT NULL,
                    data_json JSONB NOT NULL,
                    updated_at TIMESTAMPTZ DEFAULT NOW()
                );
                CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);
                """
            )
        conn.commit()


@app.on_event("startup")
def on_startup() -> None:
    init_db()


class AuthPayload(BaseModel):
    email: EmailStr
    password: str


class ProjectPayload(BaseModel):
    id: int | None = None
    name: str
    data: dict[str, Any]


def get_current_user(authorization: str | None = Header(default=None)) -> int:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Требуется токен авторизации")
    token = authorization.removeprefix("Bearer ").strip()
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT user_id FROM sessions WHERE token = %s", (token,))
            row = cur.fetchone()
    if not row:
        raise HTTPException(status_code=401, detail="Невалидная сессия")
    return row["user_id"]


@app.post("/api/auth/register")
def register(payload: AuthPayload):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM users WHERE email = %s", (payload.email.lower(),))
            if cur.fetchone():
                raise HTTPException(status_code=409, detail="Пользователь уже существует")
            pw_hash = hash_password(payload.password)
            cur.execute(
                "INSERT INTO users (email, password_hash) VALUES (%s, %s) RETURNING id",
                (payload.email.lower(), pw_hash),
            )
            user_id = cur.fetchone()["id"]
            token = secrets.token_urlsafe(32)
            cur.execute("INSERT INTO sessions (token, user_id) VALUES (%s, %s)", (token, user_id))
        conn.commit()
    return {"token": token, "user_id": user_id}


@app.post("/api/auth/login")
def login(payload: AuthPayload):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id, password_hash FROM users WHERE email = %s", (payload.email.lower(),))
            user = cur.fetchone()
            if not user or not verify_password(payload.password, user["password_hash"]):
                raise HTTPException(status_code=401, detail="Неверный email или пароль")
            token = secrets.token_urlsafe(32)
            cur.execute("INSERT INTO sessions (token, user_id) VALUES (%s, %s)", (token, user["id"]))
        conn.commit()
    return {"token": token, "user_id": user["id"]}


@app.get("/api/projects")
def list_projects(user_id: int = Depends(get_current_user)):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, name, updated_at
                FROM projects
                WHERE user_id = %s
                ORDER BY updated_at DESC
                """,
                (user_id,),
            )
            rows = cur.fetchall()
    return {"projects": rows}


@app.get("/api/projects/{project_id}")
def get_project(project_id: int, user_id: int = Depends(get_current_user)):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, name, data_json, updated_at FROM projects WHERE id = %s AND user_id = %s",
                (project_id, user_id),
            )
            row = cur.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Проект не найден")
    return row


@app.post("/api/projects")
def save_project(payload: ProjectPayload, user_id: int = Depends(get_current_user)):
    raw_json = json.dumps(payload.data, ensure_ascii=False)
    with get_conn() as conn:
        with conn.cursor() as cur:
            if payload.id is not None:
                cur.execute(
                    """
                    UPDATE projects
                    SET name = %s, data_json = %s::jsonb, updated_at = NOW()
                    WHERE id = %s AND user_id = %s
                    RETURNING id, name, updated_at
                    """,
                    (payload.name, raw_json, payload.id, user_id),
                )
                row = cur.fetchone()
                if not row:
                    raise HTTPException(status_code=404, detail="Проект не найден")
            else:
                cur.execute(
                    """
                    INSERT INTO projects (user_id, name, data_json)
                    VALUES (%s, %s, %s::jsonb)
                    RETURNING id, name, updated_at
                    """,
                    (user_id, payload.name, raw_json),
                )
                row = cur.fetchone()
        conn.commit()
    return row

@app.get("/api/auth/me")
def me(user_id: int = Depends(get_current_user)):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id, email, created_at FROM users WHERE id = %s", (user_id,))
            user = cur.fetchone()
    if not user:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    return user


@app.delete("/api/projects/{project_id}")
def delete_project(project_id: int, user_id: int = Depends(get_current_user)):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM projects WHERE id = %s AND user_id = %s RETURNING id",
                (project_id, user_id),
            )
            deleted = cur.fetchone()
        conn.commit()
    if not deleted:
        raise HTTPException(status_code=404, detail="Проект не найден")
    return {"deleted_id": deleted["id"]}