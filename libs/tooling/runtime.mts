import * as NodeChildProcessSpawner from "@effect/platform-node-shared/NodeChildProcessSpawner";
import * as NodeFileSystem from "@effect/platform-node-shared/NodeFileSystem";
import * as NodePath from "@effect/platform-node-shared/NodePath";
import * as Effect from "effect/Effect";
import type { FileSystem } from "effect/FileSystem";
import * as Layer from "effect/Layer";
import type { Path } from "effect/Path";
import * as ChildProcess from "effect/process/ChildProcess";
import { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import type { Scope } from "effect/Scope";
import * as Stream from "effect/Stream";

const platform = NodeChildProcessSpawner.layer.pipe(
  Layer.provideMerge(Layer.merge(NodeFileSystem.layer, NodePath.layer)),
);

type Services = FileSystem | Path | ChildProcessSpawner | Scope;

export function run<A, E>(program: Effect.Effect<A, E, Services>): Promise<A> {
  return Effect.runPromise(program.pipe(Effect.scoped, Effect.provide(platform)));
}

interface CommandOptions {
  readonly cwd?: string;
  readonly env?: Record<string, string | undefined>;
  readonly input?: string;
}

export const command = Effect.fn("tooling.command")(function* (
  executable: string,
  args: readonly string[],
  { cwd, env, input }: CommandOptions = {},
) {
  const spawner = yield* ChildProcessSpawner;
  const child = yield* spawner.spawn(
    ChildProcess.make(executable, args, {
      cwd,
      env,
      windowsHide: true,
      stdin: input === undefined ? "ignore" : Stream.make(new TextEncoder().encode(input)),
      stdout: "pipe",
      stderr: "pipe",
    }),
  );

  // Drain both streams concurrently. npm prints lifecycle output on stderr in JSON mode.
  const [stdout, stderr, code] = yield* Effect.all(
    [
      Stream.mkString(Stream.decodeText(child.stdout)),
      Stream.mkString(Stream.decodeText(child.stderr)),
      child.exitCode,
    ],
    { concurrency: "unbounded" },
  );

  if (code !== 0) {
    return yield* Effect.fail(new Error(`${executable} exited ${code}\n${stdout}\n${stderr}`));
  }

  return stdout;
}, Effect.scoped);

export function node(cwd: string, ...args: string[]) {
  return command(process.execPath, args, { cwd });
}

export function npm(cwd: string, ...args: string[]) {
  const cli = process.env.npm_execpath;
  if (!cli) throw new Error("Run this task through npm run.");

  return node(cwd, cli, ...args);
}
