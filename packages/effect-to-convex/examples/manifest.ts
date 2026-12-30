import { convexBytes, convexId } from "@lazyworks-dev/effect-to-convex";
import type { Manifest } from "@lazyworks-dev/effect-to-convex/codegen";
import * as S from "effect/Schema";

import { Page } from "./contracts.ts";

export const Patch = S.Struct({ owner: S.optionalKey(S.NullOr(convexId("members"))) });

export const Payload = S.Struct({
  count: S.BigInt,
  bytes: convexBytes,
  tags: S.Record(S.String, S.Array(S.Boolean)),
  score: S.Number,
  state: S.Literals(["a", "b"]),
  active: S.Literal(true),
  index: S.Literal(7n),
});

export const StorageInfo = S.Struct({
  _id: convexId("_storage"),
  _creationTime: S.Number,
  size: S.Number,
});

export const validators = {
  storageInfo: { schema: StorageInfo, direction: "encoded" },
  pageArgs: { schema: Page, direction: "encoded", fields: true },
  pageInput: { schema: Page, direction: "encoded" },
  pageOutput: { schema: Page, direction: "decoded" },
  pageRow: { schema: Page, direction: "decoded", fields: true },
  patchArgs: { schema: Patch, direction: "encoded", fields: true },
  payload: { schema: Payload, direction: "encoded" },
} satisfies Manifest;
