# Cognitive Task Automation Agent
## A Plan-Driven LLM Agent for Intelligent Task Execution

An autonomous task automation platform that understands natural language, creates multi-step plans, uses tools, executes steps, and returns structured results. Built with FastAPI, SQLite, and a modern web dashboard.

## Professional Naming Reference

| Context | Professional Name |
|---------|-------------------|
| **System / Product Name** | Cognitive Task Automation Agent |
| **Full Project Title** | A Plan-Driven LLM Agent for Intelligent Task Execution |
| **Short Description** | Plan-Driven LLM Agent for Intelligent Task Execution |
| **Backend Service** | Cognitive Task Automation Agent API |
| **Frontend Dashboard** | Execution Console |
| **Agent Core** | Plan-Driven Agent Pipeline |
| **Planner Module** | Task Planning Engine |
| **Executor Module** | Agent Execution Engine |
| **LLM Layer** | Language Model Gateway |
| **Database** | Cognitive Task Automation SQLite Store |
| **Calculator Tool** | Safe Expression Calculator |
| **Web Search Tool** | Web Retrieval Tool |
| **File Reader Tool** | Document Parser Tool |
| **Logger** | Task Audit Logger |
| **Escalation** | Human Review Handler |

## Objective

Design and implement a plan-driven ReAct-style AI agent that automates productivity tasks through tool use — including calculations, web search, and document reading — while logging every execution to a persistent database.

 Features

- **Plan-driven agent flow**: intent detection → plan generation → tool selection → step execution → final answer
- **Four agent tools**: calculator, web search, file reader, task logger (SQLite)
- **Escalation handler** for unsafe, unclear, or unsupported requests
- **OpenAI integration** when `OPENAI_API_KEY` is set in `.env`
- **Fallback mode** with rule-based planning when no API key is available
- **Responsive pastel dashboard** with task history and execution logs
- **File upload support** for `.txt`, `.pdf`, and `.docx`

 Architecture


User (Browser)
      │
      ▼
FastAPI Backend (main.py)
      │
      ├── TaskPlanner (planner.py)
      ├── TaskExecutor (executor.py)
      ├── LLMClient (llm_client.py) ──► OpenAI API or Fallback
      │
      ├── Tools
      │     ├── calculator.py
      │     ├── web_search.py
      │     └── file_reader.py
      │
      └── SQLite Database (tasks, tool_logs, files)


 Agent Flow

1. Understand user intent
2. Create a multi-step plan
3. Decide which tools are needed
4. Execute each step one by one
5. Show tool outputs
6. Produce final answer
7. Save task history

 Tools Used

| Tool | Purpose |
|------|---------|
| Calculator | Safe math evaluation (+, -, *, /, %, powers, brackets) |
| Web Search | DuckDuckGo search for online information |
| File Reader | Extract text from uploaded documents |
| Task Logger | Persist tasks, plans, tool logs, and status |
| Escalation Handler | Flag tasks needing human review |
 Setup Instructions

 1. Clone or navigate to the project

bash
cd llm_task_agent


 2. Create a virtual environment (recommended)

bash
python -m venv venv

# Windows
venv\Scripts\activate

# macOS/Linux
source venv/bin/activate


 3. Install dependencies

bash
pip install -r requirements.txt


 4. Configure environment (optional)

bash
copy .env.example .env   # Windows
cp .env.example .env     # macOS/Linux

Add your OpenAI API key to `.env` if you want LLM-powered planning:


OPENAI_API_KEY=sk-your-key-here
OPENAI_MODEL=gpt-4o-mini


The application runs fully in **fallback mode** without an API key.

 How to Run

**Option A — using run script:**

bash
python run.py


**Option B — using uvicorn directly:**

bash
uvicorn app.main:app --reload


Open your browser at: **http://127.0.0.1:8000**

 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Serve frontend dashboard |
| POST | `/api/run-agent` | Run agent with task text and optional file |
| GET | `/api/tasks` | List recent task history |
| GET | `/api/tasks/{task_id}` | Get full task details with tool logs |
| POST | `/api/upload` | Upload and extract file text |

 Example: Run Agent

bash
curl -X POST http://127.0.0.1:8000/api/run-agent -F "user_input=Calculate 25% of 4800"


 Example Tasks

1. `Calculate 25% of 4800 and explain the result`
2. `Search the web for benefits of AI agents`
3. `Summarize this uploaded document` (with file upload)
4. `Make a plan for completing my assignment`
5. `Find key points from this text file` (with .txt upload)
6. `What tools were used in my previous task?`

 Screenshots

> Add screenshots of the dashboard, execution console, and execution archive here.

 Database Schema

**tasks** — id, user_input, plan, final_answer, status, created_at

**tool_logs** — id, task_id, tool_name, tool_input, tool_output, created_at

**files** — id, task_id, filename, extracted_text, uploaded_at

 Security Notes

- Calculator uses AST parsing — no unsafe `eval()`
- File uploads validate extensions (`.txt`, `.pdf`, `.docx`)
- API keys stored in `.env`, never exposed to frontend
- Escalation for unsafe or unsupported task patterns

 Future Improvements

- Add user authentication and per-user task history
- Support additional tools (email drafts, calendar, code linting)
- Streaming responses for real-time step updates
- Vector store for long-document Q&A
- Docker deployment configuration
- Unit and integration test suite

Project Structure


llm_task_agent/
├── app/
│   ├── main.py
│   ├── agent/
│   │   ├── planner.py
│   │   ├── executor.py
│   │   ├── prompts.py
│   │   └── llm_client.py
│   ├── tools/
│   │   ├── web_search.py
│   │   ├── calculator.py
│   │   └── file_reader.py
│   ├── database/
│   │   ├── db.py
│   │   └── models.py
│   ├── static/
│   │   ├── style.css
│   │   └── script.js
│   └── templates/
│       └── index.html
├── uploads/
├── requirements.txt
├── .env.example
├── README.md
└── run.py
```

## License

MIT License — free to use and modify.
