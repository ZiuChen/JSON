import { expect, test } from "vite-plus/test";
import JsonToTS from "json-to-ts";

import {
  compressJson,
  evalJsInContext,
  formatText,
  parseJson,
  stripComments,
} from "../src/core/json";

test("formatText keeps valid JSON and decodes unicode escapes", () => {
  expect(formatText('{"a":1,"b":[true,null]}')).toBe('{"a":1,"b":[true,null]}');
  expect(formatText('{"name":"\\u4f60\\u597d"}')).toBe('{"name":"你好"}');
});

test("formatText unescapes double-escaped JSON", () => {
  expect(formatText('{\\"a\\":1}')).toBe('{"a":1}');
});

test("formatText converts URL params", () => {
  expect(JSON.parse(formatText("a=1&b=2&name=json"))).toEqual({ a: "1", b: "2", name: "json" });
});

test("formatText converts YAML", () => {
  expect(JSON.parse(formatText("a: 1\nb:\n  - x\n  - y\n"))).toEqual({ a: 1, b: ["x", "y"] });
});

test("formatText leaves unknown text untouched", () => {
  expect(formatText("hello world")).toBe("hello world");
  expect(formatText("   ")).toBe("");
});

test("compressJson drops whitespace outside strings only", () => {
  expect(compressJson('{\n  "a": "x y",\n  "b": [1, 2]\n}')).toBe('{"a":"x y","b":[1,2]}');
});

test("stripComments removes line and block comments", () => {
  const source = '{\n  // line\n  "a": 1,\n  /* block */\n  "b": "x//y"\n}';
  // Comments are blanked out instead of deleted so indentation stays intact.
  expect(stripComments(source)).toBe('{\n         \n  "a": 1,\n             \n  "b": "x//y"\n}');
});

test("stripComments can drop trailing commas", () => {
  expect(stripComments('{"a": 1,}', { trailingCommas: true })).toBe('{"a": 1 }');
});

test("evalJsInContext evaluates against the parsed JSON", () => {
  const json = parseJson('{"a":{"b":[1,2]},"list":[{"v":1},{"v":2}]}');
  expect(JSON.parse(evalJsInContext(".a.b", json))).toEqual([1, 2]);
  expect(JSON.parse(evalJsInContext(".list.map(x=>x.v)", json))).toEqual([1, 2]);
  expect(evalJsInContext(".missing", json)).toBe("// undefined");
  expect(evalJsInContext(".a..b", json).startsWith("// ")).toBe(true);
});

test("TypeScript conversion matches json-to-ts output", () => {
  const payload = parseJson('{"alpha":111,"beta":[{"id":1}],"gamma":{"delta":"x"}}') as object;
  expect(JsonToTS(payload).join("\n\n")).toContain("interface RootObject");
});

test("parseJson tolerates JSONC comments", () => {
  const source = `{
  // a line comment
  "a": 1,
  /* a block comment */
  "b": "http://example.com" // trailing
}`;
  expect(parseJson(source)).toEqual({ a: 1, b: "http://example.com" });
});

test("formatText keeps commented JSON content intact", () => {
  const source = '{\n  // note\n  "a": 1\n}';
  expect(formatText(source)).toBe(source);
});
