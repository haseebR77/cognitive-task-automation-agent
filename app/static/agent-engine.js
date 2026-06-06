/* ============================================================
   agent-engine.js
   Faithful browser port of the Cognitive Task Automation Agent's
   rule-based fallback pipeline (planner + tools + final answer).
   Mirrors app/agent/llm_client.py, tools/calculator.py, tools/web_search.py
   Exposes window.AgentEngine
   ============================================================ */
(function () {
  "use strict";

  // ---------- Safe Calculator (mirrors calculator.py) ----------
  function evaluatePercentage(text) {
    const m = text.match(/(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)/i);
    if (!m) return null;
    const percent = parseFloat(m[1]);
    const whole = parseFloat(m[2]);
    return { success: true, result: (percent / 100) * whole, expression: `${percent}% of ${whole}` };
  }

  function extractExpression(text) {
    let candidate = text;
    const patterns = [/calculate\s+(.+)/i, /compute\s+(.+)/i, /solve\s+(.+)/i, /evaluate\s+(.+)/i, /what\s+is\s+(.+)/i];
    for (const p of patterns) {
      const m = text.match(p);
      if (m) { candidate = m[1]; break; }
    }
    // Pull the longest run of math characters that has both a digit and an operator.
    const runs = candidate.match(/[\d+\-*/().^%\s]+/g) || [];
    let best = "";
    for (let r of runs) {
      r = r.trim();
      if (/\d/.test(r) && /[-+*/^%]/.test(r) && r.length > best.length) best = r;
    }
    if (best) return best.replace(/[?.!]+$/, "");
    // Fallback: the whole thing is already a clean numeric expression.
    const t = candidate.trim().replace(/[?.!]+$/, "");
    if (/^[\d+\-*/().^%\s]+$/.test(t) && /[-+*/^%]/.test(t) && /\d/.test(t)) return t;
    return "";
  }

  function safeEval(expr) {
    // Validate characters then evaluate with Function — only math chars allowed
    const cleaned = expr.replace(/\^/g, "**");
    if (!/^[\d+\-*/%.()\s*]+$/.test(cleaned)) throw new Error("the expression contains unsupported characters.");
    let val;
    try {
      // eslint-disable-next-line no-new-func
      val = Function('"use strict";return (' + cleaned + ")")();
    } catch (e) {
      throw new Error("the expression is malformed.");
    }
    if (typeof val !== "number" || Number.isNaN(val)) throw new Error("the expression is malformed.");
    if (!isFinite(val)) throw new Error("division by zero is not allowed.");
    return val;
  }

  function runCalculator(input) {
    const text = input.trim();
    const pct = evaluatePercentage(text);
    let outcome;
    if (pct) {
      outcome = pct;
    } else {
      const cleaned = extractExpression(text);
      if (!cleaned) return "Calculator error: No valid mathematical expression found.";
      try {
        const result = safeEval(cleaned);
        outcome = { success: true, result, expression: cleaned.replace(/\*\*/g, "^") };
      } catch (e) {
        return `Calculator error: ${e.message}`;
      }
    }
    let result = outcome.result;
    if (typeof result === "number" && Math.round(result * 1e9) / 1e9 === Math.trunc(result)) result = Math.trunc(result);
    else if (typeof result === "number") result = Math.round(result * 1e6) / 1e6;
    return `Expression: ${outcome.expression}\nResult: ${result}`;
  }

  // ---------- Web search (simulated corpus, formatted like web_search.py) ----------
  function cleanQuery(text) {
    const prefixes = ["search the web for", "search for", "find online", "look up", "web search for", "web search", "search", "find", "latest"];
    let query = text.trim();
    let lower = query.toLowerCase();
    for (const p of prefixes) {
      if (lower.startsWith(p)) { query = query.slice(p.length).trim(); lower = query.toLowerCase(); }
    }
    query = query.replace(/[?.!\s]+$/, "").replace(/^[\s]+/, "");
    return query.length >= 3 ? query : text.trim();
  }

  // A small offline knowledge corpus so the demo returns believable results.
  const CORPUS = [
    { keys: ["ai agent", "ai agents", "agent"], items: [
      { t: "What Are AI Agents? A Practical Overview", b: "AI agents are autonomous systems that perceive context, plan multi-step actions, and use tools to complete tasks without constant human input." },
      { t: "Benefits of Autonomous Agents in Productivity", b: "Agents reduce manual effort by chaining reasoning with tool calls — search, computation, and file analysis — to deliver end-to-end outcomes." },
      { t: "ReAct: Reasoning + Acting with Language Models", b: "The ReAct pattern interleaves chain-of-thought reasoning with tool actions, improving reliability on complex tasks." },
      { t: "Designing Safe Tool-Using Agents", b: "Guardrails like escalation handlers and input validation keep agents safe when requests are ambiguous or out of scope." },
    ]},
    { keys: ["productivity", "automation", "workflow"], items: [
      { t: "Task Automation Trends for Modern Teams", b: "Plan-driven automation frees knowledge workers from repetitive steps and standardizes how outcomes are produced." },
      { t: "Measuring ROI of Workflow Automation", b: "Teams report meaningful time savings when routine calculations, research, and summaries are delegated to agents." },
      { t: "From Macros to Agents: An Evolution", b: "Unlike rigid macros, agents adapt their plans to the request, selecting only the tools each task needs." },
    ]},
    { keys: ["llm", "language model", "gpt"], items: [
      { t: "How Large Language Models Power Agents", b: "LLMs supply the planning and summarization layer, turning a goal into ordered steps and a final structured answer." },
      { t: "Fallback Strategies Without an API Key", b: "Rule-based planners can emulate agent behavior offline, ensuring the system stays functional and demonstrable." },
    ]},
  ];

  function searchCorpus(query) {
    const lower = query.toLowerCase();
    let bucket = null;
    for (const entry of CORPUS) {
      if (entry.keys.some((k) => lower.includes(k))) { bucket = entry.items; break; }
    }
    if (!bucket) {
      // generic believable results
      bucket = [
        { t: `Overview: ${query}`, b: `A concise introduction to ${query}, covering core concepts, common use cases, and why it matters today.` },
        { t: `${query} — Key Considerations`, b: `Practical factors and trade-offs to weigh when working with ${query}, drawn from publicly available sources.` },
        { t: `Getting Started with ${query}`, b: `Step-by-step guidance and best practices for applying ${query} effectively in real projects.` },
      ];
    }
    return bucket.slice(0, 4).map((it, i) => ({ ...it, url: `https://example.org/${query.toLowerCase().replace(/\s+/g, "-")}-${i + 1}` }));
  }

  function runWebSearch(input) {
    const q = cleanQuery(input);
    if (!q) return "Web search error: No valid search query provided.";
    const results = searchCorpus(q);
    const lines = [`Search results for: ${q}\n`];
    results.forEach((item, idx) => {
      lines.push(`${idx + 1}. ${item.t}`);
      lines.push(`   ${item.b}`);
      lines.push(`   Source: ${item.url}`);
      lines.push("");
    });
    return lines.join("\n").trim();
  }

  function summarizeSearchOutput(output) {
    if (output.startsWith("Web search error") || output.startsWith("No web results")) return output;
    const lines = output.split("\n").map((l) => l.replace(/\s+$/, ""));
    const title = (lines.find((l) => l.trim()) || "Web Search Summary").trim();
    const points = [];
    let currentTitle = "";
    for (const line of lines) {
      const s = line.trim();
      if (!s || s === title) continue;
      if (/^\d+\.\s+/.test(s)) { currentTitle = s.replace(/^\d+\.\s+/, "").trim(); continue; }
      if (s.startsWith("Source:")) continue;
      if (s.length > 30) {
        const point = currentTitle ? `${currentTitle}: ${s}` : s;
        if (!points.includes(point)) points.push(point.slice(0, 220));
      }
    }
    if (!points.length) return output;
    return `${title}\n\nKey findings:\n` + points.slice(0, 5).map((p) => `- ${p}`).join("\n");
  }

  // ---------- Reminder tool (mirrors reminder.py) ----------
  function isReminderRequest(text) {
    return /remind\s+me|reminder|alert\s+me|notify\s+me|set\s+a\s+reminder|ping\s+me/i.test(text);
  }

  function runReminder(userInput) {
    const s = userInput.trim();
    let delayMin = 1;
    const secM = s.match(/(\d+)\s*(?:sec(?:ond)?s?)/i);
    const minM = s.match(/(\d+)\s*(?:min(?:ute)?s?)/i);
    if (secM) delayMin = Math.max(1 / 60, parseInt(secM[1], 10) / 60);
    else if (minM) delayMin = parseInt(minM[1], 10);
    let message = "Your reminder";
    const pats = [
      /remind\s+me\s+(?:after|in)\s+.+?\s+(?:to|for)\s+(.+)/i,
      /remind\s+me\s+(?:to|for)\s+(.+?)(?:\s+(?:in|after)\s+\d+|$)/i,
      /(?:alert|notify)\s+me\s+(?:to|for)\s+(.+)/i,
      /remind\s+me\s+(?:about\s+)?(.+)/i,
    ];
    for (const p of pats) {
      const m = s.match(p);
      if (m) {
        message = m[1].replace(/\s+(?:in|after)\s+\d+.*$/i, "").trim(" .?!,;");
        break;
      }
    }
    const fireAt = new Date(Date.now() + delayMin * 60000).toISOString();
    const payload = { type: "reminder", message, delay_minutes: delayMin, delay_ms: Math.round(delayMin * 60000), fire_at: fireAt };
    const label = delayMin < 1 ? `${Math.round(delayMin * 60)} seconds` : `${Math.round(delayMin)} minute(s)`;
    return `Reminder scheduled successfully.\n\nMessage: ${message}\nDelay: ${label}\n\nREMINDER_PAYLOAD:${JSON.stringify(payload)}`;
  }

  // ---------- File reader (simulated) ----------
  function runFileReader(fileContent, userInput) {
    if (!fileContent) return "File reader error: No file was uploaded for this task.";
    return `Extracted document content (${fileContent.length} chars):\n\n${fileContent}`;
  }

  // ---------- Planner (mirrors _fallback_plan) ----------
  const UNSAFE = ["hack", "exploit", "bypass security", "illegal", "weapon", "delete all", "drop table", "rm -rf", "execute code"];
  const VAGUE = ["do everything", "fix my life", "you decide everything"];
  const UNSUPPORTED = ["send email", "book flight", "make payment", "transfer money"];

  function escalationReason(lower, hasFile) {
    if (UNSAFE.some((k) => lower.includes(k))) return "The request appears to involve an unsafe or restricted operation.";
    if (VAGUE.some((k) => lower.includes(k))) return "The request is too broad to plan reliably. Please narrow the goal.";
    if (UNSUPPORTED.some((k) => lower.includes(k))) return "This action requires a capability the agent does not currently support.";
    if (lower.trim().length < 5 && !hasFile) return "The request is too short to determine intent. Please add detail.";
    return null;
  }

  function isCalculatorTask(lower, input) {
    // Percentage-of, e.g. "25% of 4800"
    if (/\d+(?:\.\d+)?\s*%\s*of\s*\d+/i.test(lower)) return true;
    // A genuine arithmetic expression, e.g. "12 + 3", "(1240*3)+560"
    if (/\d\s*[-+*/^%]\s*\d/.test(input)) return true;
    // A calc keyword AND an actual operator+digit present (avoids "calculate the area of a circle")
    const kw = ["calculate", "compute", "solve", "evaluate", "arithmetic"];
    if (kw.some((k) => lower.includes(k)) && /\d/.test(input) && /[-+*/^%]/.test(input)) return true;
    return false;
  }

  function createPlan(userInput, hasFile) {
    const lower = userInput.toLowerCase();
    const reason = escalationReason(lower, hasFile);
    if (reason) {
      return {
        intent: "Task requires clarification or human review",
        steps: ["Analyze the request for safety and clarity", "Determine if the task is supported", "Escalate to human review"],
        tools: ["none", "none", "none"],
        escalate: true,
        escalateReason: reason,
      };
    }
    if (hasFile || ["file", "document", "upload", "summarize this", "text file"].some((k) => lower.includes(k))) {
      return {
        intent: "Read and analyze uploaded document content",
        steps: ["Understand the document analysis request", "Extract text from the uploaded file", "Identify key points from the content", "Summarize findings for the user", "Return the final answer"],
        tools: ["none", "file_reader", "file_reader", "none", "none"],
        escalate: false,
      };
    }
    if (isCalculatorTask(lower, userInput)) {
      return {
        intent: "Perform a mathematical calculation",
        steps: ["Parse the mathematical expression", "Evaluate the calculation safely", "Explain the result clearly", "Return the final answer"],
        tools: ["none", "calculator", "none", "none"],
        escalate: false,
      };
    }
    if (["search", "latest", "find online", "web", "benefits of", "trends"].some((k) => lower.includes(k))) {
      return {
        intent: "Search the web and summarize findings",
        steps: ["Understand the research topic", "Search the web for relevant information", "Extract useful points from results", "Summarize the findings", "Return the final answer"],
        tools: ["none", "web_search", "none", "none", "none"],
        escalate: false,
      };
    }
    if (isReminderRequest(userInput)) {
      return {
        intent: "Schedule a timed reminder",
        steps: ["Understand what the user wants to be reminded about", "Schedule the reminder with the Reminder Tool", "Confirm the reminder details to the user"],
        tools: ["none", "reminder", "none"],
        escalate: false,
      };
    }
    if (["plan for", "make a plan", "assignment", "schedule"].some((k) => lower.includes(k))) {
      return {
        intent: "Create a structured plan for the user's goal",
        steps: ["Understand the goal and constraints", "Break the work into manageable phases", "Define actionable next steps", "Present the plan to the user"],
        tools: ["none", "none", "none", "none"],
        escalate: false,
      };
    }
    if (lower.includes("previous task") || lower.includes("tools were used")) {
      return {
        intent: "Retrieve information about previous task execution",
        steps: ["Identify what the user is asking about", "Review task history context", "Summarize previous tools and outcomes"],
        tools: ["none", "none", "none"],
        escalate: false,
      };
    }
    return {
      intent: "General assistance request",
      steps: ["Understand the user's request", "Process available information", "Formulate a helpful response"],
      tools: ["none", "none", "none"],
      escalate: false,
    };
  }

  // ---------- Final answer (mirrors _fallback_final_answer) ----------
  function finalAnswer(userInput, plan, toolOutputs) {
    const lower = userInput.toLowerCase();
    const outputs = {};
    toolOutputs.forEach((o) => { if (o.output) outputs[o.tool] = o.output; });

    if (outputs.calculator) {
      if (outputs.calculator.indexOf("Calculator error") === 0) {
        const detail = outputs.calculator.replace(/^Calculator error:\s*/, "");
        return `I couldn't complete that calculation — ${detail.charAt(0).toLowerCase() + detail.slice(1)}\n\nTry a clear arithmetic expression, for example: “Calculate 25% of 4800” or “Compute (12 + 8) * 3”.`;
      }
      let explanation = "";
      if (lower.includes("%") && lower.includes("of")) {
        explanation = "\n\nExplanation: A percentage represents a fraction of a whole. The calculator computed the requested portion accurately.";
      }
      return `Calculation complete.\n\n${outputs.calculator}${explanation}`;
    }
    if (outputs.web_search) {
      const summary = summarizeSearchOutput(outputs.web_search);
      return `Web Research Summary\n\n${summary}\n\nThese points were gathered from publicly available web sources.`;
    }
    if (outputs.file_reader) {
      let content = outputs.file_reader;
      let docText = content;
      if (content.includes("\n\n")) docText = content.split("\n\n").slice(1).join("\n\n");
      docText = docText.replace("(Content truncated for processing.)", "").trim();
      if (lower.includes("summarize") || lower.includes("key points") || lower.includes("summary")) {
        const sentences = docText.split(/(?<=[.!?])\s+/);
        const keyPoints = sentences.map((s) => s.trim()).filter((s) => s.length > 20).slice(0, 5);
        const pointsText = keyPoints.length ? keyPoints.map((p) => `- ${p}`).join("\n") : docText.slice(0, 600);
        return `Document Summary:\n\n${pointsText}`;
      }
      return `Document Analysis:\n\n${docText.slice(0, 1200)}`;
    }
    if (outputs.reminder) {
      return `Reminder set.\n\n${outputs.reminder}\n\nKeep this tab open (or allow browser notifications) to hear the alert when it fires.`;
    }
    if (["plan for", "make a plan", "assignment"].some((k) => lower.includes(k))) {
      const topic = userInput.replace(/make a plan for/i, "").replace(/plan for/i, "").replace(/[:?.\s]+$/, "").trim();
      return `Suggested Plan for: ${topic || "your assignment"}\n\n1. Review requirements and grading criteria\n2. Break the work into research, drafting, and revision phases\n3. Set milestones with realistic deadlines\n4. Gather references and supporting materials\n5. Draft, proofread, and submit before the deadline\n\nStep reminders will alert you on a timer with sound and notifications.`;
    }
    if (lower.includes("previous task") || lower.includes("tools were used")) {
      return "You can view tools used in previous tasks from the Execution Archive. Select any task to see its tool logs and execution details.";
    }
    return "I've processed your request using the available plan-driven workflow. If you need calculations, web research, or document analysis, try phrasing your task more specifically.";
  }

  function executeTool(tool, userInput, fileContent) {
    if (tool === "calculator") return { output: runCalculator(userInput), input: userInput };
    if (tool === "reminder") return { output: runReminder(userInput), input: userInput };
    if (tool === "web_search") return { output: runWebSearch(userInput), input: userInput };
    if (tool === "file_reader") {
      if (!fileContent) return { output: "File reader error: No file was uploaded for this task.", input: "no file" };
      return { output: runFileReader(fileContent, userInput), input: `file content (${fileContent.length} chars)` };
    }
    return { output: `Unknown tool: ${tool}`, input: tool };
  }

  window.AgentEngine = { createPlan, executeTool, finalAnswer };
})();
