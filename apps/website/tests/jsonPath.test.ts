import { expect, test } from "vite-plus/test";

import { jsonPathAt } from "../src/core/jsonPath";

const pathAt = (text: string, offset: number) =>
  jsonPathAt(text, offset).map((s) => (s.isArrayIndex ? `[${s.label}]` : s.label));

/** Path of the member nearest the first occurrence of `needle`. */
const pathIn = (text: string, needle: string, delta = 1) =>
  pathAt(text, text.indexOf(needle) + delta);

test("names nested object members from key and value positions", () => {
  const text = '{\n  "a": {\n    "b": {\n      "c": 1\n    }\n  }\n}';
  expect(pathIn(text, '"c"')).toEqual(["a", "b", "c"]);
  expect(pathIn(text, "1")).toEqual(["a", "b", "c"]);
});

test("array elements use indices, including in nested arrays", () => {
  const text = '{"list":[{"v":1},{"v":2}]}';
  expect(pathIn(text, '"v"', 2)).toEqual(["list", "[0]", "v"]);
  expect(pathIn(text, "2")).toEqual(["list", "[1]", "v"]);
  expect(pathAt("[[1,2]]", "[[1,2]]".lastIndexOf("2"))).toEqual(["[0]", "[1]"]);
});

test("literals in arrays count as elements", () => {
  expect(pathIn("[10, 20]", "20")).toEqual(["[1]"]);
});

test("brackets inside string values do not confuse the scan", () => {
  const text = '{"a": "}{[ x", "b": 2}';
  expect(pathIn(text, '"}{')).toEqual(["a"]);
  expect(pathIn(text, "2")).toEqual(["b"]);
});

test("comments are skipped like in JSONC", () => {
  const text = '{\n  // note\n  "a": /* block [ */ 1,\n  "b": 2\n}';
  expect(pathIn(text, "1", 0)).toEqual(["a"]);
  expect(pathIn(text, "2")).toEqual(["b"]);
});

test("cursor between members drops the stale key", () => {
  const text = '{"a": 1,  "b": 2}';
  expect(pathAt(text, text.indexOf('"b"') - 1)).toEqual([]);
});

test("a key is named while the cursor is inside it", () => {
  expect(pathIn('{"name": 1}', "name", 1)).toEqual(["name"]);
  expect(pathIn('{"a": 1, "name": 2}', "name", 1)).toEqual(["name"]);
});

test("cursor on a closing bracket keeps its container", () => {
  const text = '{"a": {"b": 1}}';
  expect(pathAt(text, text.indexOf("}"))).toEqual(["a", "b"]);
});

test("unterminated input degrades to the balanced prefix", () => {
  expect(pathAt('{"a": [1, 2', '{"a": [1, 2'.length)).toEqual(["a", "[1]"]);
});

test("string escapes in keys are decoded", () => {
  expect(pathIn('{"\\u4e2d\\u6587": 1}', "1")).toEqual(["中文"]);
});

test("offset is clamped and empty text yields the root", () => {
  expect(jsonPathAt("", 10)).toEqual([]);
  expect(pathAt('{"a": 1}', -5)).toEqual([]);
  expect(pathAt('{"a": 1}', 999)).toEqual([]);
});
