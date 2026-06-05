from typing import Any

from app.agent.llm_client import LLMClient


class TaskPlanner:
    """Analyzes user intent and produces a structured execution plan."""

    def __init__(self, llm_client: LLMClient | None = None) -> None:
        self.llm = llm_client or LLMClient()

    def create_plan(self, user_input: str, has_file: bool = False) -> dict[str, Any]:
        plan_data = self.llm.generate_plan(user_input, has_file)

        steps = plan_data.get("steps", [])
        tools = plan_data.get("tools", [])

        while len(tools) < len(steps):
            tools.append("none")
        tools = tools[: len(steps)]

        return {
            "intent": plan_data.get("intent", "General task"),
            "steps": steps,
            "tools": tools,
            "escalate": bool(plan_data.get("escalate", False)),
            "llm_mode": self.llm.mode,
        }
