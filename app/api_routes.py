"""
api_routes.py — FastAPI routes for the Execution Suite UI.

Endpoints expected by static/api.js:
    GET   /              -> single-page UI
    POST  /api/run       -> run a task (JSON or multipart)
    GET   /api/tasks     -> list past tasks
    GET   /api/tasks/{id} -> one task
    GET   /api/stats     -> dashboard aggregates
"""

from __future__ import annotations

import asyncio
import shutil
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.templating import Jinja2Templates
from sqlalchemy.orm import Session

from app.agent.executor import TaskExecutor, compute_stats, serialize_task_for_ui
from app.database.db import get_db, get_recent_tasks, get_task_by_id
from app.tools.file_reader import ALLOWED_EXTENSIONS, extract_text_from_file, validate_extension

BASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BASE_DIR.parent
UPLOAD_DIR = PROJECT_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

router = APIRouter()
templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))


@router.get("/", response_class=HTMLResponse)
async def index(request: Request):
    return templates.TemplateResponse(request, "index.html")


async def _run_agent_task(
    user_input: str,
    file: Optional[UploadFile],
    db: Session,
) -> dict:
    user_input = user_input.strip()
    has_upload = bool(file and file.filename)

    if not user_input and not has_upload:
        raise HTTPException(
            status_code=400,
            detail="Please enter a task description or upload a file.",
        )

    if not user_input and has_upload:
        user_input = "Summarize this uploaded document and find key points"

    file_content = None
    filename = None

    if has_upload:
        if not validate_extension(file.filename):
            raise HTTPException(
                status_code=400,
                detail=f"Invalid file type. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
            )

        safe_name = f"{uuid.uuid4().hex}_{Path(file.filename).name}"
        dest_path = UPLOAD_DIR / safe_name

        with open(dest_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        extraction = extract_text_from_file(str(dest_path), file.filename)
        if not extraction["success"]:
            dest_path.unlink(missing_ok=True)
            raise HTTPException(status_code=400, detail=extraction["error"])

        file_content = extraction["text"]
        filename = file.filename

    executor = TaskExecutor(db)
    try:
        result = await asyncio.wait_for(
            asyncio.to_thread(executor.run, user_input, file_content, filename),
            timeout=90.0,
        )
    except asyncio.TimeoutError as exc:
        raise HTTPException(
            status_code=504,
            detail="Agent execution timed out. Please try again with a simpler query.",
        ) from exc

    task = get_task_by_id(db, result["task_id"])
    if task:
        return serialize_task_for_ui(task)
    return result


@router.post("/api/run")
async def api_run(
    request: Request,
    task: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    user_input = task

    if user_input is None:
        try:
            body = await request.json()
            user_input = (body or {}).get("task")
        except Exception:
            user_input = None

    if file is None and user_input and not request.headers.get("content-type", "").startswith("multipart"):
        result = await _run_agent_task(user_input, None, db)
        return JSONResponse(result)

    result = await _run_agent_task(user_input or "", file, db)
    return JSONResponse(result)


@router.get("/api/tasks")
async def api_tasks(db: Session = Depends(get_db)):
    tasks = get_recent_tasks(db)
    return JSONResponse([serialize_task_for_ui(t) for t in tasks])


@router.get("/api/tasks/{task_id}")
async def api_task(task_id: int, db: Session = Depends(get_db)):
    task = get_task_by_id(db, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return JSONResponse(serialize_task_for_ui(task))


@router.get("/api/stats")
async def api_stats(db: Session = Depends(get_db)):
    tasks = get_recent_tasks(db, limit=1000)
    return JSONResponse(compute_stats(tasks))
