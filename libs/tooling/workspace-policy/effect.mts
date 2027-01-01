import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";
import * as S from "effect/Schema";

import { CheckFailed, command, run } from "../runtime.mts";

const repo = "https://github.com/Effect-TS/effect.git";
const dest = "repos/effect";
const pin = "repos/effect-source.json";

const Pin = S.Struct({ version: S.String, commit: S.String, tree: S.optionalKey(S.String) });
const parsePin = S.decodeUnknownSync(S.fromJsonString(Pin));
const parseRelease = S.decodeUnknownSync(
  S.fromJsonString(S.Struct({ name: S.String, version: S.String })),
);

// Only source, examples, tests and documentation. Never include dependency
// manifests, CI workflows, package manager hooks or upstream agent settings.
function allowed(path: string) {
  if (/(^|\/)(?:\.agents|\.claude|\.cursor|\.github)\//i.test(path)) return false;
  if (/(^|\/)(?:AGENTS|CLAUDE|GEMINI)\.md$/i.test(path)) return false;

  return (
    /^(LICENSE|README\.md|LLMS\.md|MIGRATION\.md)$/.test(path) ||
    /^(packages|examples|ai-docs|migration)\/.+(?:\.(?:ts|tsx|md|mdx)|\/LICENSE)$/.test(path)
  );
}

function git(cwd: string, args: string[], input?: string) {
  return command("git", args, input === undefined ? { cwd } : { cwd, input }).pipe(
    Effect.map((output) => output.trimEnd()),
  );
}

function tree(root: string) {
  return git(root, ["write-tree", "--prefix=" + dest + "/"]);
}

const upstreamTree = Effect.fn("effect.upstreamTree")(function* (
  tmp: string,
  lock: typeof Pin.Type,
) {
  const upstream = (...args: string[]) => git(tmp, args);
  const head = yield* upstream("rev-parse", "HEAD");
  if (head !== lock.commit) throw new Error("Tag does not match pinned commit.");

  const pkg = parseRelease(yield* upstream("show", "HEAD:packages/effect/package.json"));
  if (pkg.name !== "effect" || pkg.version !== lock.version) throw new Error("Unexpected release");

  const listing = yield* upstream("ls-tree", "-r", "-z", "HEAD");
  const entries = listing
    .split("\0")
    .filter(
      (line) => line.startsWith("100644 blob ") && allowed(line.slice(line.indexOf("\t") + 1)),
    );

  yield* upstream("read-tree", "--empty");
  yield* git(tmp, ["update-index", "-z", "--index-info"], entries.join("\0") + "\0");

  return yield* upstream("write-tree");
});

const refresh = Effect.fn("effect.refresh")(function* (root: string, lock: typeof Pin.Type) {
  const fs = yield* FileSystem;
  const local = (...args: string[]) => git(root, args);

  if (yield* local("status", "--porcelain", "--ignored", "-uall", "--", dest)) {
    throw new Error("Commit or move changes under repos/effect before updating.");
  }

  const tmp = yield* fs.makeTempDirectoryScoped({ prefix: "lw-effect-" });

  yield* local(
    "clone",
    "--quiet",
    "--bare",
    "--depth=1",
    "--branch",
    "effect@" + lock.version,
    repo,
    tmp,
  );
  const id = yield* upstreamTree(tmp, lock);
  if (lock.tree && lock.tree !== id)
    throw new Error("Snapshot differs from lock. Review the pin before changing it.");

  if (!(yield* local("ls-files", "--", dest)) || (yield* tree(root)) !== id) {
    const wrap = (name: string, hash: string) =>
      git(root, ["mktree"], "040000 tree " + hash + "\t" + name + "\n");

    yield* local("fetch", "--quiet", "--no-tags", "--no-write-fetch-head", tmp, id);
    const snapshot = yield* wrap("repos", yield* wrap("effect", id));

    yield* local("restore", "--staged", "--worktree", "--source=" + snapshot, "--", dest);
  }

  yield* fs.writeFileString(
    root + "/" + pin,
    JSON.stringify({ ...lock, tree: id }, null, 2) + "\n",
  );

  return { ...lock, tree: id };
});

const verify = Effect.fn("effect.verify")(function* (root: string, lock: typeof Pin.Type) {
  const listing = yield* git(root, ["ls-files", "-z", "--", dest]);
  const paths = listing.split("\0").filter(Boolean);

  if (
    !paths.includes(dest + "/LICENSE") ||
    !paths.includes(dest + "/LLMS.md") ||
    paths.some((path) => !allowed(path.slice(dest.length + 1))) ||
    (yield* tree(root)) !== lock.tree ||
    (yield* git(root, ["ls-files", "--others", "--", dest]))
  ) {
    throw new Error("Unexpected Effect reference files. Check the pin and staged tree.");
  }

  yield* git(root, ["diff", "--quiet", "--", dest]);

  console.log(`Verified Effect ${lock.version} ${lock.tree} ${paths.length} files`);
});

const main = Effect.gen(function* () {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const root = path.resolve(".");
  const sync = process.argv[2] === "--sync";

  if (sync && root !== path.resolve(import.meta.dirname, "../../..")) {
    return yield* new CheckFailed({ message: "Run effect:sync from the workspace root." });
  }

  const lock = parsePin(yield* fs.readFileString(path.join(root, pin)));

  if (!/^4\.\d+\.\d+$/.test(lock.version) || !/^[0-9a-f]{40}$/.test(lock.commit)) {
    return yield* new CheckFailed({
      message: "Use an exact stable Effect 4 version and full Git commit.",
    });
  }

  const current = sync ? yield* refresh(root, lock) : lock;

  yield* verify(root, current);
});

await run(main);
