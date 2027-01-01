import * as NodeChildProcessSpawner from "@effect/platform-node-shared/NodeChildProcessSpawner";
import * as NodeFileSystem from "@effect/platform-node-shared/NodeFileSystem";
import * as NodePath from "@effect/platform-node-shared/NodePath";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import type { FileSystem } from "effect/FileSystem";
import * as Layer from "effect/Layer";
import { Path } from "effect/Path";
import * as ChildProcess from "effect/process/ChildProcess";
import { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import type { Scope } from "effect/Scope";
import * as Stream from "effect/Stream";

const platform = NodeChildProcessSpawner.layer.pipe(
  Layer.provideMerge(Layer.mergeAll(NodeFileSystem.layer, NodePath.layer)),
);

type Services = FileSystem | Path | ChildProcessSpawner | Scope;

export class CheckFailed extends Data.TaggedError("CheckFailed")<{ readonly message: string }> {}

export async function execute<E>(program: Effect.Effect<boolean, E, Services>) {
  const success = await Effect.runPromise(
    program.pipe(
      Effect.scoped,
      Effect.provide(platform),
      Effect.catch((error) =>
        Effect.sync(() => {
          console.error(error instanceof Error ? error.message : String(error));
          return false;
        }),
      ),
    ),
  );

  return { success };
}

export const capture = Effect.fn("nx-effect.capture")(function* (
  executable: string,
  args: readonly string[],
  cwd: string,
) {
  const spawner = yield* ChildProcessSpawner;
  const child = yield* spawner.spawn(
    ChildProcess.make(executable, args, {
      cwd,
      windowsHide: true,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    }),
  );

  // Drain both pipes while the process runs, including large diagnostic reports.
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

export const command = Effect.fn("nx-effect.command")(function* (
  executable: string,
  args: readonly string[],
  root: string,
) {
  const result = yield* capture(executable, args, root);
  if (result.code !== 0) {
    return yield* new CheckFailed({
      message: result.stderr.trim() || result.stdout.trim() || executable + " failed",
    });
  }

  return result.stdout.trim();
});
