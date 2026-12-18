import assert from "node:assert/strict";
import test from "node:test";
import { assertAtLeast, assertIncludesInOrder } from "./helpers/contracts.mjs";

test("ordered inclusion accepts additions and rejects removals or reordering", () => {
  assert.doesNotThrow(() => assertIncludesInOrder(["a", "new", "b", "c", "later"], ["a", "b", "c"]));
  assert.throws(() => assertIncludesInOrder(["a", "c"], ["a", "b", "c"]), /missing or reordered "b"/);
  assert.throws(() => assertIncludesInOrder(["b", "a"], ["a", "b"]), /missing or reordered "b"/);
});

test("count floors accept growth and reject regressions", () => {
  assert.doesNotThrow(() => assertAtLeast(16, 15));
  assert.throws(() => assertAtLeast(14, 15), /at least 15, got 14/);
});
