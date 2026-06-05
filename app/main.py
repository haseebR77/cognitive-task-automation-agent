import asyncio
import shutil
import uuid
from pathlib import Path

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.agent.executor import TaskExecutor, serialize_task, serialize_task_detail
from app.database.db import get_db, get_recent_tasks, get_task_by_id, init_db
from app.tools.file_reader import ALLOWED_EXTENSIONS, extract_text_from_file, validate_extension

BASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BASE_DIR.parent
UPLOAD_DIR = PROJECT_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

app = FastAPI(
    title="Cognitive Task Automation Agent API",
    description="Plan-driven autonomous task automation service with tool-use capabilities",
    version="1.0.0",
)

app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")
templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))


@app.on_event("startup")
def on_startup() -> None:
    init_db()


@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    return templates.TemplateResponse(request, "index.html")


class RunAgentResponse(BaseModel):
    task_id: int
    user_input: str
    intent: str
    plan: list
    steps: list
    tools_used: list
    final_answer: str
    status: str
    llm_mode: str


@app.post("/api/run-agent", response_model=RunAgentResponse)
async def run_agent(
    user_input: str = Form(...),
    file: UploadFile | None = File(None),
    db: Session = Depends(get_db),
):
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
    return result


@app.get("/api/tasks")
async def list_tasks(db: Session = Depends(get_db)):
    tasks = get_recent_tasks(db)
    return {"tasks": [serialize_task(t) for t in tasks]}


@app.get("/api/tasks/{task_id}")
async def get_task(task_id: int, db: Session = Depends(get_db)):
    task = get_task_by_id(db, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    return serialize_task_detail(task)


@app.post("/api/upload")
async def upload_file(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    if not file.filename or not validate_extension(file.filename):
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

    return {
        "filename": file.filename,
        "stored_as": safe_name,
        "text_preview": extraction["text"][:500],
        "char_count": len(extraction["text"]),
    }
