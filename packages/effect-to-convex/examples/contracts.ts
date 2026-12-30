import { succeed } from "effect/Effect";
import * as S from "effect/Schema";

export const Page = S.Struct({
  limit: S.NumberFromString.check(S.isInt(), S.isGreaterThan(0)).pipe(
    S.withDecodingDefaultTypeKey(succeed(25)),
  ),
});
