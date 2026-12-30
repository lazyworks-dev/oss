import type { GenericId, Infer } from "convex/values";

import { pageInput, pageOutput, patchArgs } from "../examples/generated.ts";

const empty: Infer<typeof pageInput> = {};
const wire: Infer<typeof pageInput> = { limit: "9" };
const decoded: Infer<typeof pageOutput> = { limit: 9 };

// @ts-expect-error output needs limit
const missing: Infer<typeof pageOutput> = {};

// @ts-expect-error wrong table
const owner: Infer<typeof patchArgs.owner> = "x" as GenericId<"other">;

if (
  !pageInput.isConvexValidator ||
  pageOutput.fields.limit.kind !== "float64" ||
  patchArgs.owner.isOptional !== "optional"
) {
  throw new Error("Invalid standalone validator");
}

export { empty, wire, decoded, missing, owner };
