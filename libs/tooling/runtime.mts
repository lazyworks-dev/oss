import * as NodeChildProcessSpawner from "@effect/platform-node-shared/NodeChildProcessSpawner";
import * as NodeFileSystem from "@effect/platform-node-shared/NodeFileSystem";
import * as NodePath from "@effect/platform-node-shared/NodePath";
import * as NodeStdio from "@effect/platform-node-shared/NodeStdio";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import type { FileSystem } from "effect/FileSystem";
import * as Layer from "effect/Layer";
import { Path } from "effect/Path";
import * as ChildProcess from "effect/process/ChildProcess";
import { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import type { Scope } from "effect/Scope";
import type { Stdio } from "effect/Stdio";
import * as Stream from "effect/Stream";

export const platform = NodeChildProcessSpawner.layer.pipe(
  Layer.provideMerge(Layer.mergeAll(NodeFileSystem.layer, NodePath.layer, NodeStdio.layer)),
);

type Services = FileSystem | Path | ChildProcessSpawner | Stdio | Scope;

export class CheckFailed extends Data.TaggedError("CheckFailed")<{ readonly message: string }> {}

class CommandFailed extends Data.TaggedError("CommandFailed")<{ readonly message: string }> {}

export function run<A, E>(program: Effect.Effect<A, E, Services>): Promise<A> {
  return Effect.runPromise(program.pipe(Effect.scoped, Effect.provide(platform)));
}

interface CommandOptions {
  readonly cwd?: string;
  readonly env?: Record<string, string | undefined>;
  readonly input?: string;
}

export const capture = Effect.fn("tooling.capture")(function* (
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

  return { stdout, stderr, code };
}, Effect.scoped);

export const command = Effect.fn("tooling.command")(function* (
  executable: string,
  args: readonly string[],
  options?: CommandOptions,
) {
  const { stdout, stderr, code } = yield* capture(executable, args, options);

  if (code !== 0) {
    return yield* new CommandFailed({
      message: `${executable} exited ${code}\n${stdout}\n${stderr}`,
    });
  }

  return stdout;
});

export function node(cwd: string, ...args: string[]) {
  return command(process.execPath, args, { cwd });
}

export const npm = Effect.fn("tooling.npm")(function* (cwd: string, ...args: string[]) {
  const path = yield* Path;
  const runner = process.env.npm_execpath;

  // npm_execpath names the parent runner, which can be pnpm's native executable.
  if (runner && path.basename(runner) === "npm-cli.js") return yield* node(cwd, runner, ...args);
  if (process.platform !== "win32") return yield* command("npm", args, { cwd });

  // Run Node's bundled CLI directly. Windows npm.cmd would require a shell.
  const cli = path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");

  return yield* node(cwd, cli, ...args);
});
