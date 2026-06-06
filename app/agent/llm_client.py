import json
import os
import re
from typing import Any

from dotenv import load_dotenv

from app.agent.prompts import EXECUTOR_SUMMARY_PROMPT, PLANNER_SYSTEM_PROMPT, PLANNER_USER_TEMPLATE
from app.tools.reminder import is_reminder_request

load_dotenv()


class LLMClient:
    """OpenAI-backed client with rule-based fallback when no API key is available."""

    def __init__(self) -> None:
        self.api_key = os.getenv("OPENAI_API_KEY", "").strip()
        self.model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        self.use_openai = bool(self.api_key)
        self._client = None

        if self.use_openai:
            try:
                from openai import OpenAI

                self._client = OpenAI(api_key=self.api_key, timeout=30.0)
            except Exception:
                self.use_openai = False

    @property
    def mode(self) -> str:
        return "openai" if self.use_openai else "fallback"

    def generate_plan(self, user_input: str, has_file: bool = False) -> dict[str, Any]:
        if is_reminder_request(user_input):
            return self._fallback_plan(user_input, has_file)
        if self.use_openai and self._client:
            return self._openai_plan(user_input, has_file)
        return self._fallback_plan(user_input, has_file)

    def generate_final_answer(
        self,
        user_input: str,
        plan: list[str],
        tool_outputs: list[dict],
    ) -> str:
        if self.use_openai and self._client:
            return self._openai_final_answer(user_input, plan, tool_outputs)
        return self._fallback_final_answer(user_input, plan, tool_outputs)

    def _openai_plan(self, user_input: str, has_file: bool) -> dict[str, Any]:
        prompt = PLANNER_USER_TEMPLATE.format(
            user_input=user_input,
            has_file="yes" if has_file else "no",
        )
        try:
            response = self._client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": PLANNER_SYSTEM_PROMPT},
                    {"role": "user", "content": prompt},
                ],
                temperature=0.3,
                response_format={"type": "json_object"},
            )
            content = response.choices[0].message.content or "{}"
            data = json.loads(content)
            return self._normalize_plan(data, user_input, has_file)
        except Exception:
            return self._fallback_plan(user_input, has_file)

    def _openai_final_answer(
        self,
        user_input: str,
        plan: list[str],
        tool_outputs: list[dict],
    ) -> str:
        context = "\n".join(
            f"- {item['tool']}: {item['output'][:800]}" for item in tool_outputs
        )
        try:
            response = self._client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": EXECUTOR_SUMMARY_PROMPT},
                    {
                        "role": "user",
                        "content": (
                            f"User request: {user_input}\n\n"
                            f"Plan:\n" + "\n".join(f"{i}. {s}" for i, s in enumerate(plan, 1)) +
                            f"\n\nTool outputs:\n{context}\n\nProvide the final answer."
                        ),
                    },
                ],
                temperature=0.4,
            )
            return response.choices[0].message.content or self._fallback_final_answer(
                user_input, plan, tool_outputs
            )
        except Exception:
            return self._fallback_final_answer(user_input, plan, tool_outputs)

    def _fallback_plan(self, user_input: str, has_file: bool) -> dict[str, Any]:
        lower = user_input.lower()
        escalate = self._should_escalate(lower, has_file)

        if escalate:
            return {
                "intent": "Task requires clarification or human review",
                "steps": [
                    "Analyze the request for safety and clarity",
                    "Determine if the task is supported",
                    "Escalate to human review",
                ],
                "tools": ["none", "none", "none"],
                "escalate": True,
            }

        if has_file or any(k in lower for k in ("file", "document", "upload", "summarize this", "text file")):
            return {
                "intent": "Read and analyze uploaded document content",
                "steps": [
                    "Understand the document analysis request",
                    "Extract text from the uploaded file",
                    "Identify key points from the content",
                    "Summarize findings for the user",
                    "Return the final answer",
                ],
                "tools": ["none", "file_reader", "file_reader", "none", "none"],
                "escalate": False,
            }

        if self._is_calculator_task(lower, user_input):
            return {
                "intent": "Perform a mathematical calculation",
                "steps": [
                    "Parse the mathematical expression",
                    "Evaluate the calculation safely",
                    "Explain the result clearly",
                    "Return the final answer",
                ],
                "tools": ["none", "calculator", "none", "none"],
                "escalate": False,
            }

        if any(k in lower for k in ("search", "latest", "find online", "web", "benefits of", "trends")):
            return {
                "intent": "Search the web and summarize findings",
                "steps": [
                    "Understand the research topic",
                    "Search the web for relevant information",
                    "Extract useful points from results",
                    "Summarize the findings",
                    "Return the final answer",
                ],
                "tools": ["none", "web_search", "none", "none", "none"],
                "escalate": False,
            }

        if is_reminder_request(user_input):
            return {
                "intent": "Schedule a timed reminder",
                "steps": [
                    "Understand what the user wants to be reminded about",
                    "Schedule the reminder with the Reminder Tool",
                    "Confirm the reminder details to the user",
                ],
                "tools": ["none", "reminder", "none"],
                "escalate": False,
            }

        if any(k in lower for k in ("plan for", "make a plan", "assignment", "schedule")):
            return {
                "intent": "Create a structured plan for the user's goal",
                "steps": [
                    "Understand the goal and constraints",
                    "Break the work into manageable phases",
                    "Define actionable next steps",
                    "Present the plan to the user",
                ],
                "tools": ["none", "none", "none", "none"],
                "escalate": False,
            }

        if "previous task" in lower or "tools were used" in lower:
            return {
                "intent": "Retrieve information about previous task execution",
                "steps": [
                    "Identify what the user is asking about",
                    "Review task history context",
                    "Summarize previous tools and outcomes",
                ],
                "tools": ["none", "none", "none"],
                "escalate": False,
            }

        return {
            "intent": "General assistance request",
            "steps": [
                "Understand the user's request",
                "Process available information",
                "Formulate a helpful response",
            ],
            "tools": ["none", "none", "none"],
            "escalate": False,
        }

    def _fallback_final_answer(
        self,
        user_input: str,
        plan: list[str],
        tool_outputs: list[dict],
    ) -> str:
        lower = user_input.lower()
        outputs = {item["tool"]: item["output"] for item in tool_outputs if item.get("output")}

        if "calculator" in outputs:
            calc_out = outputs["calculator"]
            explanation = ""
            if "%" in user_input.lower() and "of" in user_input.lower():
                explanation = (
                    "\n\nExplanation: A percentage represents a fraction of a whole. "
                    "The calculator computed the requested portion accurately."
                )
            return f"Calculation complete.\n\n{calc_out}{explanation}"

        if "web_search" in outputs:
            from app.tools.web_search import summarize_search_output

            search_out = outputs["web_search"]
            summary = summarize_search_output(search_out)
            return (
                "Web Research Summary\n\n"
                f"{summary}\n\n"
                "These points were gathered from publicly available web sources."
            )

        if "file_reader" in outputs:
            content = outputs["file_reader"]
            doc_text = content
            if "\n\n" in content:
                doc_text = content.split("\n\n", 1)[1]
            doc_text = doc_text.replace("(Content truncated for processing.)", "").strip()

            if "summarize" in lower or "key points" in lower or "summary" in lower:
                sentences = re.split(r"(?<=[.!?])\s+", doc_text)
                key_points = [s.strip() for s in sentences if len(s.strip()) > 20][:5]
                points_text = "\n".join(f"- {p}" for p in key_points) if key_points else doc_text[:600]
                return f"Document Summary:\n\n{points_text}"
            return f"Document Analysis:\n\n{doc_text[:1200]}"

        if "reminder" in outputs:
            return (
                "Reminder set.\n\n"
                f"{outputs['reminder']}\n\n"
                "Keep this tab open (or allow browser notifications) to hear the alert when it fires."
            )

        if any(k in lower for k in ("plan for", "make a plan", "assignment")):
            topic = user_input.replace("make a plan for", "").replace("plan for", "").strip(" :?.")
            return (
                f"Suggested Plan for: {topic or 'your assignment'}\n\n"
                "1. Review requirements and grading criteria\n"
                "2. Break the work into research, drafting, and revision phases\n"
                "3. Set milestones with realistic deadlines\n"
                "4. Gather references and supporting materials\n"
                "5. Draft, proofread, and submit before the deadline\n\n"
                "Step reminders will alert you on a timer with sound and notifications."
            )

        if "previous task" in lower or "tools were used" in lower:
            return (
                "You can view tools used in previous tasks from the Task History panel. "
                "Select any task to see its tool logs and execution details."
            )

        return (
            "I've processed your request using the available plan-driven workflow. "
            "If you need calculations, web research, or document analysis, "
            "try phrasing your task more specifically."
        )

    def _should_escalate(self, lower: str, has_file: bool) -> bool:
        unsafe_keywords = [
            "hack", "exploit", "bypass security", "illegal", "weapon",
            "delete all", "drop table", "rm -rf", "execute code",
        ]
        if any(k in lower for k in unsafe_keywords):
            return True

        vague_patterns = ["do everything", "fix my life", "you decide everything"]
        if any(k in lower for k in vague_patterns):
            return True

        unsupported = ["send email", "book flight", "make payment", "transfer money"]
        if any(k in lower for k in unsupported):
            return True

        if len(lower.strip()) < 5 and not has_file:
            return True

        return False

    def _is_calculator_task(self, lower: str, user_input: str) -> bool:
        calc_keywords = ["calculate", "compute", "solve", "percentage", "percent", "arithmetic"]
        if any(k in lower for k in calc_keywords):
            return True
        if re.search(r"\d+\s*[%+\-*/^]\s*\d+", user_input):
            return True
        if re.search(r"\d+\s*%\s*of\s*\d+", lower):
            return True
        return False

    def _normalize_plan(self, data: dict, user_input: str, has_file: bool) -> dict[str, Any]:
        fallback = self._fallback_plan(user_input, has_file)
        steps = data.get("steps") or fallback["steps"]
        tools = data.get("tools") or fallback["tools"]

        while len(tools) < len(steps):
            tools.append("none")
        tools = tools[: len(steps)]

        return {
            "intent": data.get("intent") or fallback["intent"],
            "steps": steps,
            "tools": tools,
            "escalate": bool(data.get("escalate", False)),
        }
