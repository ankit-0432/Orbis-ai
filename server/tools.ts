// Safe server-side tool definitions and implementations for ASTRA AI.
// Math evaluation uses a strict recursive-descent parser (no eval or Function constructor).

export interface ToolCallLog {
  name: string;
  arguments: Record<string, unknown>;
  result: string;
}

const MATH_CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

const MATH_FUNCS: Record<string, (...args: number[]) => number> = {
  sqrt: Math.sqrt,
  abs: Math.abs,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  log: Math.log,
  ln: Math.log,
  log10: Math.log10,
  log2: Math.log2,
  exp: Math.exp,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  min: Math.min,
  max: Math.max,
  pow: Math.pow,
};

export function safeCalculate(expression: string): { result?: number; error?: string } {
  const input = expression.replace(/×/g, "*").replace(/÷/g, "/").replace(/\s+/g, "");
  if (!input || input.length > 200) {
    return { error: "Expression must be between 1 and 200 characters." };
  }
  if (!/^[0-9a-zA-Z+\-*/^%().,]+$/.test(input)) {
    return { error: "Expression contains unsupported characters." };
  }

  let pos = 0;

  function peek(): string {
    return input[pos] ?? "";
  }

  function consume(): string {
    return input[pos++] ?? "";
  }

  function parseExpression(): number {
    let left = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = consume();
      const right = parsePower();
      if (op === "*") left *= right;
      else if (op === "/") {
        if (right === 0) throw new Error("Division by zero");
        left /= right;
      } else {
        if (right === 0) throw new Error("Modulo by zero");
        left %= right;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek() === "^") {
      consume();
      const exponent = parsePower(); // right-associative
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === "+") {
      consume();
      return parseUnary();
    }
    if (peek() === "-") {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (peek() === "(") {
      consume();
      const val = parseExpression();
      if (consume() !== ")") throw new Error("Mismatched parentheses");
      return val;
    }

    if (/[0-9.]/.test(peek())) {
      const start = pos;
      let dotSeen = false;
      while (/[0-9.]/.test(peek())) {
        if (peek() === ".") {
          if (dotSeen) throw new Error("Invalid number format");
          dotSeen = true;
        }
        consume();
      }
      const num = Number(input.slice(start, pos));
      if (!Number.isFinite(num)) throw new Error("Invalid number literal");
      return num;
    }

    if (/[a-zA-Z]/.test(peek())) {
      const start = pos;
      while (/[a-zA-Z0-9]/.test(peek())) consume();
      const ident = input.slice(start, pos).toLowerCase();

      if (peek() === "(") {
        const fn = MATH_FUNCS[ident];
        if (!fn) throw new Error(`Unknown function: ${ident}`);
        consume(); // '('
        const args: number[] = [];
        if (peek() !== ")") {
          args.push(parseExpression());
          while (peek() === ",") {
            consume();
            args.push(parseExpression());
          }
        }
        if (consume() !== ")") throw new Error(`Unclosed call to ${ident}`);
        const res = fn(...args);
        if (!Number.isFinite(res)) throw new Error("Result is not finite");
        return res;
      }

      if (ident in MATH_CONSTANTS) {
        return MATH_CONSTANTS[ident];
      }
      throw new Error(`Unknown identifier: ${ident}`);
    }

    throw new Error(`Unexpected token at position ${pos}`);
  }

  try {
    const value = parseExpression();
    if (pos !== input.length) {
      return { error: `Unexpected trailing characters at position ${pos}` };
    }
    if (!Number.isFinite(value)) {
      return { error: "Result is infinite or undefined." };
    }
    const rounded = Math.abs(value) < 1e12 ? Number(value.toPrecision(12)) : value;
    return { result: rounded };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to parse expression." };
  }
}

export function convertUnits(value: number, fromUnit: string, toUnit: string): { result?: string; error?: string } {
  const from = fromUnit.trim().toLowerCase();
  const to = toUnit.trim().toLowerCase();

  // Temperature conversions
  const tempUnits = new Set(["c", "f", "k", "celsius", "fahrenheit", "kelvin"]);
  if (tempUnits.has(from) && tempUnits.has(to)) {
    const norm = (u: string) => u[0];
    let celsius = value;
    if (norm(from) === "f") celsius = ((value - 32) * 5) / 9;
    else if (norm(from) === "k") celsius = value - 273.15;
    let out = celsius;
    if (norm(to) === "f") out = (celsius * 9) / 5 + 32;
    else if (norm(to) === "k") out = celsius + 273.15;
    return { result: `${Number(out.toFixed(4))} ${toUnit}` };
  }

  const groups: Record<string, Record<string, number>> = {
    length: {
      m: 1, meter: 1, meters: 1,
      km: 1000, kilometer: 1000, kilometers: 1000,
      cm: 0.01, mm: 0.001,
      mi: 1609.344, mile: 1609.344, miles: 1609.344,
      ft: 0.3048, foot: 0.3048, feet: 0.3048,
      in: 0.0254, inch: 0.0254, inches: 0.0254,
      yd: 0.9144,
    },
    weight: {
      kg: 1, kilogram: 1, kilograms: 1,
      g: 0.001, gram: 0.001, grams: 0.001,
      mg: 0.000001,
      lb: 0.45359237, lbs: 0.45359237, pound: 0.45359237, pounds: 0.45359237,
      oz: 0.028349523125, ounce: 0.028349523125,
    },
    data: {
      b: 1, byte: 1, bytes: 1,
      kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4,
    },
    time: {
      s: 1, sec: 1, second: 1, seconds: 1,
      min: 60, minute: 60, minutes: 60,
      hr: 3600, h: 3600, hour: 3600, hours: 3600,
      day: 86400, days: 86400,
    },
  };

  for (const map of Object.values(groups)) {
    if (from in map && to in map) {
      const converted = (value * map[from]) / map[to];
      return { result: `${Number(converted.toPrecision(10))} ${toUnit}` };
    }
  }
  return { error: `Unsupported unit conversion from "${fromUnit}" to "${toUnit}".` };
}

export function analyzePythonSnippet(code: string): Record<string, unknown> {
  const lines = code.split(/\r?\n/);
  const nonEmpty = lines.filter((l) => l.trim().length > 0 && !l.trim().startsWith("#"));
  const imports = lines
    .map((l) => l.trim())
    .filter((l) => l.startsWith("import ") || l.startsWith("from "));
  const functions = lines
    .map((l) => l.trim().match(/^def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => m[1]);
  const classes = lines
    .map((l) => l.trim().match(/^class\s+([a-zA-Z_][a-zA-Z0-9_]*)/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => m[1]);
  const loopLines = nonEmpty.filter((l) => /^\s*(for|while)\s+/.test(l)).length;
  const maxIndent = lines.reduce((acc, l) => {
    if (!l.trim()) return acc;
    const match = l.match(/^(\s*)/);
    return Math.max(acc, match ? match[1].length : 0);
  }, 0);
  const hasEvalRisk = /\b(eval|exec|pickle\.loads|os\.system)\s*\(/.test(code);
  const hasBareExcept = /except\s*:/.test(code);

  return {
    total_lines: lines.length,
    code_lines: nonEmpty.length,
    imports,
    functions,
    classes,
    loop_count: loopLines,
    max_indentation_spaces: maxIndent,
    static_warnings: [
      ...(hasEvalRisk ? ["Uses potentially unsafe dynamic execution or deserialization (eval/exec/pickle/os.system)."] : []),
      ...(hasBareExcept ? ["Contains a bare 'except:' clause; catch specific exception types instead."] : []),
    ],
    note: "Static structural analysis only; code is not executed on the server.",
  };
}

export const ASTRA_FUNCTION_TOOLS = [
  {
    type: "function" as const,
    name: "calculate_math",
    description:
      "Evaluate an exact mathematical expression (supports +, -, *, /, ^, %, parentheses, sqrt, abs, sin, cos, tan, log, log10, exp, round, min, max, pi, e). Always use this for precise arithmetic.",
    parameters: {
      type: "object",
      properties: {
        expression: {
          type: "string",
          description: "The math expression to evaluate, e.g. '(1450 * 0.18) + sqrt(625)'.",
        },
      },
      required: ["expression"],
    },
  },
  {
    type: "function" as const,
    name: "convert_units",
    description: "Convert a numeric measurement between common length, weight, data storage, time, or temperature units.",
    parameters: {
      type: "object",
      properties: {
        value: { type: "number", description: "Numeric value to convert." },
        from_unit: { type: "string", description: "Source unit, e.g. 'km', 'lb', 'c', 'gb'." },
        to_unit: { type: "string", description: "Target unit, e.g. 'mi', 'kg', 'f', 'mb'." },
      },
      required: ["value", "from_unit", "to_unit"],
    },
  },
  {
    type: "function" as const,
    name: "get_current_datetime",
    description: "Get the current UTC date, time, and optional timezone-formatted timestamp.",
    parameters: {
      type: "object",
      properties: {
        timezone: {
          type: "string",
          description: "Optional IANA timezone name, e.g. 'UTC', 'Asia/Kolkata', 'America/New_York'.",
        },
      },
    },
  },
  {
    type: "function" as const,
    name: "analyze_python_code",
    description:
      "Statically inspect a Python code snippet for structure (lines, imports, functions, classes, loops, nesting depth) and common safety warnings without executing it.",
    parameters: {
      type: "object",
      properties: {
        code: { type: "string", description: "Python source code to inspect." },
      },
      required: ["code"],
    },
  },
];

export function executeTool(name: string, args: Record<string, unknown>): Record<string, unknown> {
  if (name === "calculate_math") {
    const expr = typeof args.expression === "string" ? args.expression : "";
    return safeCalculate(expr);
  }
  if (name === "convert_units") {
    const val = Number(args.value);
    const fromUnit = typeof args.from_unit === "string" ? args.from_unit : "";
    const toUnit = typeof args.to_unit === "string" ? args.to_unit : "";
    if (!Number.isFinite(val)) return { error: "Invalid numeric value." };
    return convertUnits(val, fromUnit, toUnit);
  }
  if (name === "get_current_datetime") {
    const tz = typeof args.timezone === "string" && args.timezone.trim() ? args.timezone.trim() : "UTC";
    const now = new Date();
    try {
      const formatted = new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        dateStyle: "full",
        timeStyle: "long",
      }).format(now);
      return { iso_utc: now.toISOString(), timezone: tz, formatted };
    } catch {
      return { iso_utc: now.toISOString(), timezone: "UTC", formatted: now.toUTCString(), warning: `Unknown timezone "${tz}", fell back to UTC.` };
    }
  }
  if (name === "analyze_python_code") {
    const code = typeof args.code === "string" ? args.code : "";
    return analyzePythonSnippet(code);
  }
  return { error: `Unknown tool: ${name}` };
}
