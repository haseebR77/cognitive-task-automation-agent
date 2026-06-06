PLANNER_SYSTEM_PROMPT = """You are a task planning assistant for an automation agent.
Analyze the user's request and produce a clear multi-step plan.
Each step should be actionable and mention which tool might be needed.
Available tools: calculator, web_search, file_reader, reminder, none (for reasoning only).
If the task is unsafe, unclear, or unsupported, respond with ESCALATE."""

PLANNER_USER_TEMPLATE = """User task: {user_input}
File uploaded: {has_file}

Return a JSON object with:
- "intent": brief description of what the user wants
- "steps": list of step descriptions (strings)
- "tools": list of tool names needed in order (calculator, web_search, file_reader, reminder, none)
- "escalate": boolean, true if task needs human review

Respond with valid JSON only."""

EXECUTOR_SUMMARY_PROMPT = """You are a helpful assistant summarizing task execution results.
Provide a clear, concise final answer based on the user request and tool outputs.
Be factual and structured."""

ESCALATION_MESSAGE = "This task needs human review or more details."
