from pathlib import Path

ALLOWED_EXTENSIONS = {".txt", ".pdf", ".docx"}


def validate_extension(filename: str) -> bool:
    return Path(filename).suffix.lower() in ALLOWED_EXTENSIONS


def extract_text_from_file(file_path: str, filename: str) -> dict:
    """Extract text content from supported file types."""
    ext = Path(filename).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        return {
            "success": False,
            "error": f"Unsupported file type '{ext}'. Allowed: .txt, .pdf, .docx",
            "text": "",
        }

    try:
        if ext == ".txt":
            text = _read_txt(file_path)
        elif ext == ".pdf":
            text = _read_pdf(file_path)
        elif ext == ".docx":
            text = _read_docx(file_path)
        else:
            return {"success": False, "error": "Unsupported file type.", "text": ""}

        text = text.strip()
        if not text:
            return {"success": False, "error": "File appears to be empty.", "text": ""}

        return {"success": True, "text": text, "error": None}
    except Exception as exc:
        return {"success": False, "error": f"Failed to read file: {exc}", "text": ""}


def _read_txt(file_path: str) -> str:
    with open(file_path, "r", encoding="utf-8", errors="replace") as handle:
        return handle.read()


def _read_pdf(file_path: str) -> str:
    try:
        from PyPDF2 import PdfReader
    except ImportError:
        raise ImportError("PyPDF2 is not installed.")

    reader = PdfReader(file_path)
    pages = []
    for page in reader.pages:
        content = page.extract_text()
        if content:
            pages.append(content)
    return "\n".join(pages)


def _read_docx(file_path: str) -> str:
    try:
        from docx import Document
    except ImportError:
        raise ImportError("python-docx is not installed.")

    document = Document(file_path)
    return "\n".join(p.text for p in document.paragraphs if p.text.strip())


def run_file_reader(file_content: str, task: str = "") -> str:
    """Format file content for agent consumption."""
    if not file_content or not file_content.strip():
        return "File reader error: No file content available."

    preview_limit = 4000
    text = file_content.strip()
    truncated = len(text) > preview_limit
    display = text[:preview_limit] + ("..." if truncated else "")

    header = "Document content extracted successfully."
    if task:
        header += f"\nTask context: {task}"

    note = "\n(Content truncated for processing.)" if truncated else ""
    return f"{header}\n\n{display}{note}"
