import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkZbr, suggest, type Signatures } from "./zbr-check.ts";

const signatures = JSON.parse(readFileSync(new URL("./zbr-signatures.json", import.meta.url), "utf8")) as Signatures;
const messages = (code: string) => checkZbr(code, signatures).map((p) => `${p.severity}: ${p.message}`);

test("valid code has no problems", () => {
  assert.deepEqual(messages("Hello Zusername, you rolled Zrandom{1;6}"), []);
  assert.deepEqual(messages("Zif{Zvar{x};hi;bye}"), []);
});

test("unknown functions get a suggestion", () => {
  assert.deepEqual(messages("Zusernmae{}"), ["error: Zusernmae is not a function. Did you mean Zusername?"]);
  assert.deepEqual(messages("ZtotallyMadeUp{x}"), ["error: ZtotallyMadeUp is not a function"]);
  assert.equal(suggest("usernmae", signatures), "username");
});

test("wrong argument counts are reported", () => {
  assert.match(messages("Zrandom{1}")[0], /needs at least 2 arguments, got 1/);
  assert.match(messages("Zrandom{1;2;3;4;5}")[0], /takes at most 2 arguments, got 5/);
  assert.deepEqual(messages("Zrandom{1;2}"), []);
});

test("problems inside arguments are found", () => {
  assert.deepEqual(messages("Zif{true;Zbogus{x};ok}"), ["error: Zbogus is not a function"]);
});

test("an unclosed call is reported", () => {
  assert.match(messages("Zvar{hello")[0], /never closed/);
});

test("functions without braces", () => {
  assert.deepEqual(messages("Hi Zusername!"), []);
  assert.deepEqual(messages("Zrandom is cool, see Zabs and ZaddButton"), []);
  assert.deepEqual(messages("Zebra crossing"), []);
});

test("bare function names in text are hinted", () => {
  assert.deepEqual(messages("Pong! ping ms"), ['hint: "ping" is plain text here. Write Zping to run it.']);
});

test("comments and escapes are skipped", () => {
  assert.deepEqual(messages("// Zbogus{x}\nhello"), []);
  assert.deepEqual(messages("hello // Zbogus{x}"), []);
  assert.deepEqual(messages("see https://example.com/Zbogus"), []);
  assert.deepEqual(messages("\\Zbogus{x} and \\{ok\\}"), []);
});

test("multiline calls and positions", () => {
  const code = "Zvar{\n  Zbogus{x}\n}";
  const [problem] = checkZbr(code, signatures);
  assert.equal(code.slice(problem.start, problem.end), "Zbogus");
});

test("runtime functions are not checked as registry functions", () => {
  assert.deepEqual(messages("Zrepeat{3;hi}"), []);
  assert.deepEqual(messages("ZforSplit{a,b;,;Zvar{x}}"), []);
});
