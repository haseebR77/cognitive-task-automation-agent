import json
from pathlib import Path

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker

from app.database.models import Base, Task, ToolLog, UploadedFile

BASE_DIR = Path(__file__).resolve().parent.parent.parent
DATABASE_URL = f"sqlite:///{BASE_DIR / 'tasks.db'}"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


_TASK_MIGRATIONS = {
    "intent": "TEXT",
    "steps_json": "TEXT",
    "tools_used_json": "TEXT",
    "escalation_reason": "TEXT",
    "duration_ms": "INTEGER",
}


def _migrate_task_columns() -> None:
    inspector = inspect(engine)
    if "tasks" not in inspector.get_table_names():
        return
    existing = {col["name"] for col in inspector.get_columns("tasks")}
    with engine.begin() as conn:
        for name, col_type in _TASK_MIGRATIONS.items():
            if name not in existing:
                conn.execute(text(f"ALTER TABLE tasks ADD COLUMN {name} {col_type}"))


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
    _migrate_task_columns()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def create_task(db, user_input: str, plan: list | str, status: str = "running") -> Task:
    plan_text = json.dumps(plan) if isinstance(plan, list) else plan
    task = Task(user_input=user_input, plan=plan_text, status=status)
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


def update_task(
    db,
    task_id: int,
    final_answer: str,
    status: str,
    *,
    intent: str | None = None,
    steps: list | None = None,
    tools_used: list | None = None,
    escalation_reason: str | None = None,
    duration_ms: int | None = None,
) -> Task:
    task = db.query(Task).filter(Task.id == task_id).first()
    if task:
        task.final_answer = final_answer
        task.status = status
        if intent is not None:
            task.intent = intent
        if steps is not None:
            task.steps_json = json.dumps(steps)
        if tools_used is not None:
            task.tools_used_json = json.dumps(tools_used)
        if escalation_reason is not None:
            task.escalation_reason = escalation_reason
        if duration_ms is not None:
            task.duration_ms = duration_ms
        db.commit()
        db.refresh(task)
    return task


def log_tool_usage(db, task_id: int, tool_name: str, tool_input: str, tool_output: str) -> ToolLog:
    log = ToolLog(
        task_id=task_id,
        tool_name=tool_name,
        tool_input=tool_input,
        tool_output=tool_output,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log


def save_uploaded_file(db, task_id: int, filename: str, extracted_text: str) -> UploadedFile:
    record = UploadedFile(
        task_id=task_id,
        filename=filename,
        extracted_text=extracted_text,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def get_recent_tasks(db, limit: int = 200) -> list[Task]:
    return db.query(Task).order_by(Task.created_at.desc()).limit(limit).all()


def get_task_by_id(db, task_id: int) -> Task | None:
    return db.query(Task).filter(Task.id == task_id).first()
