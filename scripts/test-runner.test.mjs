import { test } from "node:test";
import assert from "node:assert/strict";
import { runSuites } from "./test.mjs";

test("QA-01 each suite failure causes a nonzero result and later suites run", async () => {
  for (let failure = 0; failure < 3; failure++) {
    const seen = [];
    const result = await runSuites([[0], [1], [2]], async (index) => {
      seen.push(index);
      return index === failure ? 1 : 0;
    });
    assert.equal(result, 1);
    assert.deepEqual(seen, [0, 1, 2]);
  }
  assert.equal(await runSuites([[0]], async () => 0), 0);
  const seen = [];
  assert.equal(await runSuites([[0], [1]], async (index) => {
    seen.push(index);
    if (index === 0) throw new Error("start failed");
    return 0;
  }), 1);
  assert.deepEqual(seen, [0, 1]);
});
