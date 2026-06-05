import json
from typing import Any

from sqlalchemy.orm import Session

from app.agent.llm_client import LLMClient
from app.agent.planner import TaskPlanner
from app.agent.prompts import ESCALATION_MESSAGE
from app.database.db import create_task, log_tool_usage, save_uploaded_file, update_task
from app.tools.calculator import run_calculator
from app.tools.file_reader import run_file_reader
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
    ) -> dict[str, Any]:
        update_task(self.db, task_id, final_answer, status)

        return {
            "task_id": task_id,
            "user_input": user_input,
            "intent": plan_data.get("intent", ""),
            "plan": plan_data.get("steps", []),
            "steps": steps_log,
            "tools_used": tools_used,
            "final_answer": final_answer,
            "status": status,
            "llm_mode": plan_data.get("llm_mode", self.llm.mode),
        }


def serialize_task(task) -> dict[str, Any]:
    plan = []
    if task.plan:
        try:
            plan = json.loads(task.plan)
        except json.JSONDecodeError:
            plan = [task.plan]

    return {
        "id": task.id,
        "user_input": task.user_input,
        "plan": plan,
        "final_answer": task.final_answer,
        "status": task.status,
        "created_at": task.created_at.isoformat() if task.created_at else None,
    }


def serialize_task_detail(task) -> dict[str, Any]:
    data = serialize_task(task)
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
