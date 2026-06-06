import json
import time
from typing import Any

from sqlalchemy.orm import Session

from app.agent.llm_client import LLMClient
from app.agent.planner import TaskPlanner
from app.agent.prompts import ESCALATION_MESSAGE
from app.database.db import create_task, log_tool_usage, save_uploaded_file, update_task
from app.tools.calculator import run_calculator
from app.tools.file_reader import run_file_reader
from app.tools.reminder import run_reminder
from app.tools.web_search import run_web_search


class TaskExecutor:
    """Executes a plan step-by-step using available tools."""

    def __init__(self, db: Session, llm_client: LLMClient | None = None) -> None:
        self.db = db
        self.llm = llm_client or LLMClient()
        self.planner = TaskPlanner(self.llm)

    def run(
        self,
        user_input: str,
        file_content: str | None = None,
        filename: str | None = None,
    ) -> dict[str, Any]:
        started = time.time()
        has_file = bool(file_content and file_content.strip())
        plan_data = self.planner.create_plan(user_input, has_file)

        task = create_task(
            self.db,
            user_input=user_input,
            plan=plan_data["steps"],
            status="running",
        )

        if filename and file_content:
            save_uploaded_file(self.db, task.id, filename, file_content)

        if plan_data.get("escalate"):
            return self._finalize(
                task.id,
                user_input,
                plan_data,
                steps_log=[],
                tools_used=[],
                final_answer=ESCALATION_MESSAGE,
                status="escalated",
                started=started,
                escalation_reason=plan_data.get("escalate_reason")
                or "The request needs human review before the agent can proceed.",
            )

        steps_log: list[dict] = []
        tools_used: list[str] = []
        tool_outputs: list[dict] = []

        for idx, (step, tool) in enumerate(zip(plan_data["steps"], plan_data["tools"]), start=1):
            tool = (tool or "none").lower().strip()
            step_result = {
                "step_number": idx,
                "description": step,
                "tool": tool if tool != "none" else None,
                "output": "",
                "status": "completed",
            }

            if tool == "none" or not tool:
                step_result["output"] = "Reasoning step completed."
                steps_log.append(step_result)
                continue

            output, tool_input = self._execute_tool(tool, user_input, file_content)
            step_result["output"] = output
            step_result["tool"] = tool

            if tool not in tools_used:
                tools_used.append(tool)

            log_tool_usage(self.db, task.id, tool, tool_input, output)
            tool_outputs.append({"tool": tool, "output": output, "step": step})
            steps_log.append(step_result)

        final_answer = self.llm.generate_final_answer(
            user_input,
            plan_data["steps"],
            tool_outputs,
        )

        return self._finalize(
            task.id,
            user_input,
            plan_data,
            steps_log,
            tools_used,
            final_answer,
            status="completed",
            started=started,
        )

    def _execute_tool(
        self,
        tool: str,
        user_input: str,
        file_content: str | None,
    ) -> tuple[str, str]:
        if tool == "calculator":
            return run_calculator(user_input), user_input

        if tool == "web_search":
            return run_web_search(user_input), user_input

        if tool == "file_reader":
            if not file_content:
                return "File reader error: No file was uploaded for this task.", "no file"
            output = run_file_reader(file_content, user_input)
            return output, f"file content ({len(file_content)} chars)"

        if tool == "reminder":
            output = run_reminder(user_input)
            return output, user_input

        return f"Unknown tool: {tool}", tool

    def _finalize(
        self,
        task_id: int,
        user_input: str,
        plan_data: dict,
        steps_log: list,
        tools_used: list,
        final_answer: str,
        status: str,
        *,
        started: float,
        escalation_reason: str | None = None,
    ) -> dict[str, Any]:
        duration_ms = max(int((time.time() - started) * 1000), 1)
        update_task(
            self.db,
            task_id,
            final_answer,
            status,
            intent=plan_data.get("intent", ""),
            steps=steps_log,
            tools_used=tools_used,
            escalation_reason=escalation_reason,
            duration_ms=duration_ms,
        )

        return {
            "task_id": task_id,
            "user_input": user_input,
            "intent": plan_data.get("intent", ""),
            "plan": plan_data.get("steps", []),
            "steps": steps_log,
            "tools_used": tools_used,
            "final_answer": final_answer,
            "status": status,
            "escalation_reason": escalation_reason,
            "duration_ms": duration_ms,
            "created_at": None,
            "llm_mode": plan_data.get("llm_mode", self.llm.mode),
        }


def _load_json_list(value) -> list:
    if not value:
        return []
    try:
        data = json.loads(value)
        return data if isinstance(data, list) else []
    except json.JSONDecodeError:
        return []


def _reconstruct_steps(task) -> list[dict[str, Any]]:
    stored = _load_json_list(task.steps_json)
    if stored:
        return stored

    plan = _load_json_list(task.plan)
    if not plan and task.plan:
        plan = [task.plan]

    tool_logs = sorted(task.tool_logs, key=lambda log: log.id)
    steps: list[dict[str, Any]] = []
    log_idx = 0
    for i, desc in enumerate(plan):
        step = {
            "step_number": i + 1,
            "description": desc,
            "tool": None,
            "output": "Reasoning step completed.",
        }
        if log_idx < len(tool_logs):
            log = tool_logs[log_idx]
            step["tool"] = log.tool_name
            step["output"] = log.tool_output or ""
            log_idx += 1
        steps.append(step)
    return steps


def serialize_task_for_ui(task) -> dict[str, Any]:
    plan = _load_json_list(task.plan)
    if not plan and task.plan:
        try:
            plan = json.loads(task.plan)
        except json.JSONDecodeError:
            plan = [task.plan]

    steps = _reconstruct_steps(task)
    tools_used = _load_json_list(task.tools_used_json)
    if not tools_used:
        tools_used = list(dict.fromkeys(
            log.tool_name for log in sorted(task.tool_logs, key=lambda item: item.id)
        ))

    return {
        "task_id": task.id,
        "user_input": task.user_input,
        "intent": task.intent or "",
        "plan": plan,
        "steps": steps,
        "tools_used": tools_used,
        "final_answer": task.final_answer or "",
        "status": task.status,
        "escalation_reason": task.escalation_reason,
        "duration_ms": task.duration_ms or 1500,
        "created_at": task.created_at.isoformat() if task.created_at else None,
    }


def serialize_task(task) -> dict[str, Any]:
    return serialize_task_for_ui(task)


def serialize_task_detail(task) -> dict[str, Any]:
    data = serialize_task_for_ui(task)
    data["tool_logs"] = [
        {
            "id": log.id,
            "tool_name": log.tool_name,
            "tool_input": log.tool_input,
            "tool_output": log.tool_output,
            "created_at": log.created_at.isoformat() if log.created_at else None,
        }
        for log in task.tool_logs
    ]
    data["files"] = [
        {
            "id": f.id,
            "filename": f.filename,
            "extracted_text": (f.extracted_text[:500] + "...") if f.extracted_text and len(f.extracted_text) > 500 else f.extracted_text,
            "uploaded_at": f.uploaded_at.isoformat() if f.uploaded_at else None,
        }
        for f in task.files
    ]
    return data


def compute_stats(tasks: list) -> dict[str, Any]:
    total = len(tasks)
    completed = sum(1 for t in tasks if t.status == "completed")
    escalated = sum(1 for t in tasks if t.status == "escalated")
    tools_invoked = 0
    step_count = 0
    for task in tasks:
        tools = _load_json_list(task.tools_used_json)
        if not tools:
            tools = [log.tool_name for log in task.tool_logs]
        tools_invoked += len(tools)
        steps = _reconstruct_steps(task)
        step_count += len(steps)

    return {
        "total": total,
        "completed": completed,
        "escalated": escalated,
        "success_rate": round((completed / total) * 100) if total else 0,
        "tools_invoked": tools_invoked,
        "avg_steps": round(step_count / total, 1) if total else 0,
    }
