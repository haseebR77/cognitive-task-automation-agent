from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.api_routes import router
from app.database.db import init_db

BASE_DIR = Path(__file__).resolve().parent

app = FastAPI(
    title="Cognitive Task Automation Agent API",
    description="Plan-driven autonomous task automation service with tool-use capabilities",
    version="1.0.0",
)

app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")
app.include_router(router)


@app.on_event("startup")
def on_startup() -> None:
    init_db()
