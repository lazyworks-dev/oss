import assert from "node:assert/strict";
import test from "node:test";

import {
  zid,
  zodOutputToConvex,
  zodOutputToConvexFields,
  zodToConvex,
  zodToConvexFields,
} from "convex-helpers/server/zod4";
import { z } from "zod";

import { modes } from "../examples/app.ts";

const page = z.object({ limit: z.string().pipe(z.coerce.number()).default(25) });

for (const [mode, validators] of Object.entries(modes)) {
  void test(`${mode} matches the equivalent Zod helper projections`, () => {
    assert.deepEqual(validators.pageInput, zodToConvex(page));
    assert.deepEqual(validators.pageOutput, zodOutputToConvex(page));
    assert.deepEqual(validators.pageArgs, zodToConvexFields(page.shape));
    assert.deepEqual(validators.pageRow, zodOutputToConvexFields(page.shape));
    assert.deepEqual(
      validators.patchArgs,
      zodToConvexFields({ owner: zid("members").nullable().optional() }),
    );
  });
}
