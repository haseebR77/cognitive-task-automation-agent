# Cognitive Task Automation Agent

An AI agent that takes a task in plain English, builds a plan, runs the right tools, and shows the result in a web dashboard.

**Built with:** FastAPI · SQLite · React UI

---

## Quick Start

```bash
cd cognitive-task-automation-agent
python -m venv venv
venv\Scripts\activate          # Windows
pip install -r requirements.txt
python run.py
```

Open **http://127.0.0.1:8000**

> Works without an API key. Add `OPENAI_API_KEY` to `.env` (copy from `.env.example`) for smarter planning.

---

## What It Does

1. You type a task (or upload a file)
2. The agent detects intent and creates a step-by-step plan
3. It runs tools as needed — calculator, web search, file reader, reminders
4. Results appear live in the Execution Console and are saved to history

---

## Dashboard Pages

| Page | Purpose |
|------|---------|
| **Dashboard** | Stats, charts, recent tasks |
| **Task Composer** | Write and run a new task |
| **Execution Console** | Watch each step execute |
| **History** | Browse past tasks |
| **Tools** | See what each tool does |
| **Settings** | Theme, reminders, notifications |

---

## Try These Tasks

```
Calculate 25% of 4800 and explain the result
Search the web for benefits of AI agents
Make a plan for completing my assignment
Remind me after 1 minute to drink water
```

Upload a `.txt`, `.pdf`, or `.docx` file and ask: *"Summarize this document"*

---

## Tools

| Tool | What it does |
|------|-------------|
| **Calculator** | Safe math (+, −, ×, ÷, %, powers) |
| **Web Search** | Finds and summarizes online information |
| **File Reader** | Extracts text from uploaded documents |
| **Reminder** | Schedules timed alerts with sound + notification |
| **Task Logger** | Saves every run to SQLite |

---

## API (optional)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/run` | Run a task (`{"task": "..."}`) |
| GET | `/api/tasks` | List task history |
| GET | `/api/tasks/{id}` | Get one task |
| GET | `/api/stats` | Dashboard stats |

---

## Project Layout

```
app/
├── main.py              # App entry point
├── api_routes.py        # REST API + UI routes
├── agent/               # Planner, executor, LLM client
├── tools/               # Calculator, search, files, reminders
├── database/            # SQLite models
├── static/              # Frontend (React + JSX)
└── templates/           # HTML shell
run.py                   # Start script
requirements.txt
```

---

## License

MIT
