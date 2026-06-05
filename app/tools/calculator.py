import ast
import operator
import re

ALLOWED_OPERATORS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
    ast.USub: operator.neg,
    ast.UAdd: operator.pos,
}


class SafeCalculator:
    """Evaluate mathematical expressions safely using AST parsing."""

    def evaluate(self, expression: str) -> dict:
        expression = expression.strip()
        if not expression:
            return {"success": False, "error": "Empty expression provided.", "result": None}

        percent_result = self._evaluate_percentage(expression)
        if percent_result is not None:
            return percent_result

        cleaned = self._extract_expression(expression)
        if not cleaned:
            return {
                "success": False,
                "error": "No valid mathematical expression found.",
                "result": None,
            }

        cleaned = cleaned.replace("^", "**")

        try:
            tree = ast.parse(cleaned, mode="eval")
            result = self._eval_node(tree.body)
            return {"success": True, "result": result, "expression": cleaned, "error": None}
        except ZeroDivisionError:
            return {"success": False, "error": "Division by zero is not allowed.", "result": None}
        except (SyntaxError, ValueError, TypeError) as exc:
            return {"success": False, "error": f"Invalid expression: {exc}", "result": None}

    def _extract_expression(self, text: str) -> str:
        patterns = [
            r"calculate\s+(.+)",
            r"compute\s+(.+)",
            r"solve\s+(.+)",
            r"what\s+is\s+(.+)",
            r"evaluate\s+(.+)",
        ]
        lower = text.lower()
        for pattern in patterns:
            match = re.search(pattern, lower, re.IGNORECASE)
            if match:
                return match.group(1).strip().rstrip("?.!")

        math_chars = re.findall(r"[\d+\-*/().%\^ ]+", text)
        if math_chars:
            candidate = max(math_chars, key=len).strip()
            if re.search(r"\d", candidate) and " of " not in candidate.lower():
                return candidate

        if re.search(r"[\d+\-*/().]", text) and " of " not in text.lower():
            return text

        return ""

    def _evaluate_percentage(self, text: str) -> dict | None:
        match = re.search(
            r"(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)",
            text,
            re.IGNORECASE,
        )
        if not match:
            return None

        percent = float(match.group(1))
        whole = float(match.group(2))
        result = (percent / 100) * whole
        expression = f"{percent}% of {whole}"
        return {"success": True, "result": result, "expression": expression, "error": None}

    def _eval_node(self, node):
        if isinstance(node, ast.Constant):
            if isinstance(node.value, (int, float)):
                return node.value
            raise ValueError("Only numeric constants are allowed.")
        if isinstance(node, ast.BinOp):
            op_type = type(node.op)
            if op_type not in ALLOWED_OPERATORS:
                raise ValueError(f"Operator {op_type.__name__} is not supported.")
            left = self._eval_node(node.left)
            right = self._eval_node(node.right)
            return ALLOWED_OPERATORS[op_type](left, right)
        if isinstance(node, ast.UnaryOp):
            op_type = type(node.op)
            if op_type not in ALLOWED_OPERATORS:
                raise ValueError(f"Unary operator {op_type.__name__} is not supported.")
            return ALLOWED_OPERATORS[op_type](self._eval_node(node.operand))
        raise ValueError(f"Unsupported expression element: {type(node).__name__}")


def run_calculator(expression: str) -> str:
    calc = SafeCalculator()
    outcome = calc.evaluate(expression)

    if not outcome["success"]:
        return f"Calculator error: {outcome['error']}"

    result = outcome["result"]
    if isinstance(result, float) and result == int(result):
        result = int(result)

    return f"Expression: {outcome['expression']}\nResult: {result}"
