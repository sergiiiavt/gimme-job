// Shared assertions for additive content. Learning tracks, navigation groups, and
// catalogs grow over time; existing IDs must survive and keep their relative order,
// but adding an item must not require editing an unrelated test.
import assert from "node:assert/strict";

/** Asserts every expected value is present in `actual`, in the same relative order. */
export function assertIncludesInOrder(actual, expected, message = "existing items must remain in order") {
  let cursor = 0;
  for (const value of expected) {
    const found = actual.indexOf(value, cursor);
    assert.ok(found >= 0, `${message}: missing or reordered ${JSON.stringify(value)} in ${JSON.stringify(actual)}`);
    cursor = found + 1;
  }
}

/** Asserts a count is a non-regression floor, never an exact target. */
export function assertAtLeast(actual, minimum, message = "count must not regress") {
  assert.ok(actual >= minimum, `${message}: expected at least ${minimum}, got ${actual}`);
}
