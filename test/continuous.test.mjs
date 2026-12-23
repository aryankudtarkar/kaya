import test from "node:test";
import assert from "node:assert/strict";
import { spokenEdit } from "../src/questions.ts";
import { completedMonths } from "../src/calculator.ts";
test("voice edits require compatible context and leave approval manual", () => {
  assert.deepEqual(spokenEdit("Actually, twelve months.", "compare"), {
    kind: "period",
    months: 12,
  });
  assert.equal(spokenEdit("Exclude Rahul", "allocate").kind, "refine");
  assert.deepEqual(spokenEdit("Limited to five.", "allocate"), {
    kind: "refine",
    text: "limit to five",
  });
  assert.notEqual(spokenEdit("Exclude Rahul", "compare")?.kind, "refine");
  assert.equal(spokenEdit("Approve it", "allocate").kind, "manual");
  assert.deepEqual(completedMonths("2024-03-30", 3), [
    "2023-12-01",
    "2024-02-29",
  ]);
});
