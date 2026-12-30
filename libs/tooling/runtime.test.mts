import assert from "node:assert/strict";
import test from "node:test";

import { command, run } from "./runtime.mts";

test("subprocesses preserve stdin and keep diagnostics out of JSON", async () => {
  const program = "process.stderr.write('x'.repeat(1000000)); process.stdin.pipe(process.stdout)";
  const input = JSON.stringify({ message: "Español", zero: "\\0" });

  const stdout = await run(command(process.execPath, ["-e", program], { input }));

  assert.equal(stdout, input);
});

test("a failed process reports its exit status and captured diagnostics", async () => {
  const program = "console.log('output');console.error('failure');process.exitCode = 23";

  await assert.rejects(
    run(command(process.execPath, ["-e", program])),
    /23[\s\S]*output[\s\S]*failure/,
  );
});
