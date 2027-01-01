import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { command, platform } from "./runtime.mts";

layer(platform)("Tooling runtime", (it) => {
  it.effect("subprocesses preserve stdin and keep diagnostics out of JSON", () =>
    Effect.gen(function* () {
      const program =
        "process.stderr.write('x'.repeat(1000000)); process.stdin.pipe(process.stdout)";
      const input = JSON.stringify({ message: "Español", zero: "\\0" });

      const stdout = yield* command(process.execPath, ["-e", program], { input });

      assert.strictEqual(stdout, input);
    }),
  );

  it.effect("a failed process reports its exit status and captured diagnostics", () =>
    Effect.gen(function* () {
      const program = "console.log('output');console.error('failure');process.exitCode = 23";
      const error = yield* Effect.flip(command(process.execPath, ["-e", program]));

      assert.match(error.message, /23[\s\S]*output[\s\S]*failure/);
    }),
  );
});
