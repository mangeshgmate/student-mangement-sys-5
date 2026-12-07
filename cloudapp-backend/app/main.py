import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

from . import models  # noqa: E402
from .auth import hash_password  # noqa: E402
from .database import Base, SessionLocal, engine  # noqa: E402
from .routers import (  # noqa: E402
    announcements_router,
    assignments_router,
    auth_router,
    misc_router,
    submissions_router,
)


def seed_admin() -> None:
    """Creates the admin account on first startup (credentials come from .env)."""
    email = os.getenv("ADMIN_EMAIL", "admin@1234").strip().lower()
    password = os.getenv("ADMIN_PASSWORD", "admin123")
    name = os.getenv("ADMIN_NAME", "System Administrator")

    db = SessionLocal()
    try:
        if not db.query(models.User).filter(models.User.email == email).first():
            db.add(
                models.User(
                    full_name=name,
                    email=email,
                    hashed_password=hash_password(password),
                    role=models.RoleEnum.admin,
                )
            )
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed_admin()
    yield


app = FastAPI(title="CloudApp API", version="2.0.0", lifespan=lifespan)

origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(assignments_router.router)
app.include_router(submissions_router.router)
app.include_router(announcements_router.router)
app.include_router(misc_router.router)


@app.get("/")
def root():
    return {"status": "ok", "service": "CloudApp API"}


@app.get("/health")
def health():
    return {"status": "healthy"}
