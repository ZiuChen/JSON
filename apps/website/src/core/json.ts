import JSONBigFactory from "json-bigint";
import yaml from "js-yaml";
import { xmlStringToJsonString } from "./xml.ts";

const JSONBig = JSONBigFactory();

/** Parses JSON with JSONC tolerance: line and block comments are ignored. */
export function parseJson(text: string): unknown {
  return JSONBig.parse(stripComments(text));
}

export function stringifyJson(value: unknown): string {
  return JSONBig.stringify(value, null, 4);
}

export function isJsonString(text: string): boolean {
  return Boolean(text) && /^\s*(\{[\s\S]*\}|\[[\s\S]*\])\s*$/.test(text);
}

export function evalJsInContext(js: string, context: unknown): string {
  let output: unknown = "";
  try {
    // The JS filter is a first-class feature of the original plugin:
    // the expression runs against the parsed JSON as "this".
    output = function (this: unknown) {
      // eslint-disable-next-line no-eval
      return eval("this" + js);
    }.call(context);
  } catch (error) {
    return "// " + (error as Error).message;
  }
  if (typeof output === "string" && isJsonString(output)) {
    try {
      output = JSONBig.parse(output);
    } catch {
      /* keep raw string */
    }
  }
  if (output === undefined) return "// undefined";
  if (typeof output === "function") return "// function";
  return JSONBig.stringify(output, null, 4);
}

/**
 * Sniffs plain JSON, URL params, XML and YAML and returns JSON when possible.
 * Ported 1:1 from the uTools "JSON 编辑器" plugin.
 */
export function formatText(text: string): string {
  if (!text.trim()) return "";

  if (isJsonString(text)) {
    if (/\\u[0-9a-f]/i.test(text)) {
      text = text.replace(/\\u[\da-f]{4}/gi, (match) =>
        String.fromCharCode(parseInt(match.substring(2), 16)),
      );
    }
    try {
      JSON.parse(stripComments(text));
      return text;
    } catch {
      if (text.includes('\\"')) {
        const unescaped = text.replaceAll('\\"', '"');
        try {
          JSON.parse(stripComments(unescaped));
          return unescaped;
        } catch {
          /* keep original */
        }
      }
      return text;
    }
  }

  if (/^(?:[^\s=&]{1,40}=[^\s=&]*&)+[^\s=&]{1,40}=[^\s=&]*$/.test(text)) {
    const params = Object.fromEntries(new URLSearchParams(text));
    return JSONBig.stringify(params, null, 4);
  }

  if (
    text.trim().startsWith("<") &&
    text.trim().endsWith(">") &&
    /<(\w+?)(?: .*)?>[\s\S]*<\/\1>/.test(text)
  ) {
    return xmlStringToJsonString(text);
  }

  if (/^\w{1,40}:($| )/m.test(text)) {
    try {
      return JSONBig.stringify(yaml.load(text), null, 4);
    } catch {
      return text;
    }
  }

  return text;
}

/** Removes whitespace outside of string literals. */
export function compressJson(text: string): string {
  const length = text.length;
  let result = "";
  let isInsideString = false;

  for (let i = 0; i < length; i += 1) {
    const char = text.charAt(i);
    switch (char) {
      case " ":
      case "\n":
      case "\r":
      case "\t":
        if (isInsideString) result += char;
        break;
      case '"':
        if (i > 0 && text.charAt(i - 1) !== "\\") isInsideString = !isInsideString;
        result += char;
        break;
      default:
        result += char;
    }
  }

  return result;
}

const SINGLE_COMMENT = Symbol("singleComment");
const MULTI_COMMENT = Symbol("multiComment");

const isEscaped = (text: string, index: number): boolean => {
  let cursor = index - 1;
  let backslashes = 0;
  while (text[cursor] === "\\") {
    cursor -= 1;
    backslashes += 1;
  }
  return Boolean(backslashes % 2);
};

/** Strips `//` and multi-line comments while preserving layout. */
export function stripComments(
  jsonString: string,
  {
    whitespace = true,
    trailingCommas = false,
  }: { whitespace?: boolean; trailingCommas?: boolean } = {},
): string {
  if (typeof jsonString !== "string") {
    throw new TypeError(
      `Expected argument \`jsonString\` to be a \`string\`, got \`${typeof jsonString}\``,
    );
  }

  const blank = whitespace
    ? (text: string, start: number, end?: number) =>
        (end === undefined ? text.slice(start) : text.slice(start, end)).replace(/\S/g, " ")
    : () => "";

  let isInsideString = false;
  let isInsideComment: false | typeof SINGLE_COMMENT | typeof MULTI_COMMENT = false;
  let offset = 0;
  let buffer = "";
  let result = "";
  let commaOffset = -1;

  for (let i = 0; i < jsonString.length; i++) {
    const char = jsonString[i];
    const next = jsonString[i + 1];

    if (!isInsideComment && char === '"' && !isEscaped(jsonString, i)) {
      isInsideString = !isInsideString;
    }
    if (isInsideString) continue;

    if (isInsideComment || char + next !== "//") {
      if (isInsideComment === SINGLE_COMMENT && char + next === "\r\n") {
        i++;
        isInsideComment = false;
        buffer += blank(jsonString, offset, i);
        offset = i;
        continue;
      }

      if (isInsideComment === SINGLE_COMMENT && char === "\n") {
        isInsideComment = false;
        buffer += blank(jsonString, offset, i);
        offset = i;
      } else if (!isInsideComment && char + next === "/*") {
        buffer += jsonString.slice(offset, i);
        offset = i;
        isInsideComment = MULTI_COMMENT;
        i++;
        continue;
      } else if (isInsideComment === MULTI_COMMENT && char + next === "*/") {
        i++;
        isInsideComment = false;
        buffer += blank(jsonString, offset, i + 1);
        offset = i + 1;
        continue;
      } else if (trailingCommas && !isInsideComment) {
        if (commaOffset !== -1) {
          if (char === "}" || char === "]") {
            buffer += jsonString.slice(offset, i);
            result += blank(buffer, 0, 1) + buffer.slice(1);
            buffer = "";
            offset = i;
            commaOffset = -1;
          } else if (char !== " " && char !== "\t" && char !== "\r" && char !== "\n") {
            buffer += jsonString.slice(offset, i);
            offset = i;
            commaOffset = -1;
          }
        } else if (char === ",") {
          result += buffer + jsonString.slice(offset, i);
          buffer = "";
          offset = i;
          commaOffset = i;
        }
      }
    } else {
      buffer += jsonString.slice(offset, i);
      offset = i;
      isInsideComment = SINGLE_COMMENT;
      i++;
    }
  }

  return result + buffer + (isInsideComment ? blank(jsonString, offset) : jsonString.slice(offset));
}
