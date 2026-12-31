import { expect, it } from "@effect/vitest";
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
  it(`${mode} matches the equivalent Zod helper projections`, () => {
    expect(validators.pageInput).toStrictEqual(zodToConvex(page));
    expect(validators.pageOutput).toStrictEqual(zodOutputToConvex(page));
    expect(validators.pageArgs).toStrictEqual(zodToConvexFields(page.shape));
    expect(validators.pageRow).toStrictEqual(zodOutputToConvexFields(page.shape));
    expect(validators.patchArgs).toStrictEqual(
      zodToConvexFields({ owner: zid("members").nullable().optional() }),
    );
  });
}
