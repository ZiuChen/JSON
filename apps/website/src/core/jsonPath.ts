/** A breadcrumb segment: an object property key or an array element index. */
export interface JsonPathSegment {
  /** Property name, or the element index as a decimal string. */
  label: string;
  /** True when the segment selects an array element (`[3]`), false for a key. */
  isArrayIndex: boolean;
  /** Document offset of the selecting token, used for reveal-on-click. */
  offset: number;
}

interface Frame {
  kind: "object" | "array";
  /** How this container is selected in its parent; null for the root. */
  segment: JsonPathSegment | null;
  /** Last property key seen in this object before the cursor. */
  key: string | null;
  keyStart: number;
  /** Index of the array element in progress, -1 before the first element. */
  index: number;
  elementStart: number;
  /** True right after `[` or `,`: the next value starts a new element. */
  atElementStart: boolean;
}

const LITERAL_START = /[-\dtfn]/;

const decodeString = (text: string, start: number, end: number): string => {
  const raw = text.slice(start, end);
  try {
    return JSON.parse(raw) as string;
  } catch {
    return raw.replace(/^"|"$/g, "");
  }
};

const nextNonSpaceIs = (text: string, from: number, char: string): boolean => {
  let i = from;
  while (i < text.length && /\s/.test(text[i])) i += 1;
  return text[i] === char;
};

/** Finds the offset of the closing quote, or -1 when the string never closes. */
const skipString = (text: string, from: number): number => {
  for (let i = from; i < text.length; i += 1) {
    if (text[i] === "\\") {
      i += 1;
      continue;
    }
    if (text[i] === '"') return i;
  }
  return -1;
};

/**
 * Computes the JSON path at a cursor offset with a JSONC-aware lexer. The scan
 * is purely lexical, so partially typed or broken JSON still yields the path
 * of the innermost enclosing container that still balances.
 */
export function jsonPathAt(text: string, offset: number): JsonPathSegment[] {
  const end = Math.max(0, Math.min(offset, text.length));
  const stack: Frame[] = [];
  let inString = false;
  let stringStart = 0;

  const startElement = (frame: Frame, at: number) => {
    frame.index += 1;
    frame.atElementStart = false;
    frame.elementStart = at;
  };

  // The scan consumes the character under the cursor as well: clicking a key
  // or a value must name that member, not the one before it.
  let i = 0;
  while (i <= end && i < text.length) {
    const ch = text[i];
    const next = text[i + 1];
    const top = stack[stack.length - 1];

    if (inString) {
      if (ch === "\\") {
        i += 2;
        continue;
      }
      if (ch === '"') {
        inString = false;
        if (top?.kind === "object" && nextNonSpaceIs(text, i + 1, ":")) {
          top.key = decodeString(text, stringStart, i + 1);
          top.keyStart = stringStart;
        }
      }
      i += 1;
      continue;
    }

    if (ch === "/" && next === "/") {
      while (i < text.length && text[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }

    if (ch === '"') {
      if (top?.kind === "array" && top.atElementStart) startElement(top, i);
      inString = true;
      stringStart = i;
      i += 1;
      continue;
    }

    if (ch === "{" || ch === "[") {
      if (top?.kind === "array" && top.atElementStart) startElement(top, i);
      const segment =
        top === undefined
          ? null
          : top.kind === "object"
            ? {
                label: top.key ?? "",
                isArrayIndex: false,
                offset: top.key === null ? i : top.keyStart,
              }
            : { label: String(top.index), isArrayIndex: true, offset: top.elementStart };
      stack.push({
        kind: ch === "{" ? "object" : "array",
        segment,
        key: null,
        keyStart: -1,
        index: -1,
        elementStart: i,
        atElementStart: true,
      });
      i += 1;
      continue;
    }

    // The cursor sits on a closing bracket: keep its frame on the stack so
    // the path still names the container the bracket belongs to.
    if ((ch === "}" || ch === "]") && i === end) break;

    if (ch === "}" || ch === "]") {
      stack.pop();
      i += 1;
      continue;
    }

    if (ch === ",") {
      if (top?.kind === "array") top.atElementStart = true;
      else if (top?.kind === "object") top.key = null;
      i += 1;
      continue;
    }

    if (top?.kind === "array" && top.atElementStart && LITERAL_START.test(ch)) startElement(top, i);
    i += 1;
  }

  const segments: JsonPathSegment[] = [];
  for (const frame of stack) {
    if (frame.segment) segments.push(frame.segment);
  }

  const top = stack[stack.length - 1];
  if (top === undefined) return segments;

  if (inString && top.kind === "object") {
    // The cursor is inside a string: when it closes into a colon it is a key
    // being typed, so it should name the member even before the colon lands.
    const close = skipString(text, stringStart + 1);
    if (close >= 0 && nextNonSpaceIs(text, close + 1, ":")) {
      segments.push({
        label: decodeString(text, stringStart, close + 1),
        isArrayIndex: false,
        offset: stringStart,
      });
      return segments;
    }
  }

  if (top.kind === "object" && top.key !== null) {
    segments.push({ label: top.key, isArrayIndex: false, offset: top.keyStart });
  } else if (top.kind === "array" && !top.atElementStart && top.index >= 0) {
    segments.push({ label: String(top.index), isArrayIndex: true, offset: top.elementStart });
  }

  return segments;
}
