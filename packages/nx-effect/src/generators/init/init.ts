import {
  addProjectConfiguration,
  getProjects,
  installPackagesTask,
  logger,
  readJson,
  updateProjectConfiguration,
  writeJson,
  type TargetConfiguration,
  type Tree,
} from "@nx/devkit";

import { versions } from "../../internal/config.js";
import { configureEditor, configureTypeScript } from "./settings.js";

interface PackageJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  scripts?: Record<string, string>;
}

interface Options {
  readonly project?: string;
  readonly skipInstall?: boolean;
}

function targets(project: string, existing: Record<string, TargetConfiguration> = {}) {
  const next = { ...existing };

  for (const name of ["prepare", "diagnostics", "doctor"]) {
    const executor = "@lazyworks-dev/nx-effect:" + name;
    const target = existing[name];
    if (target && target.executor !== executor) {
      throw new Error(
        project + ":" + name + " already exists. Choose another project with --project.",
      );
    }

    next[name] = { ...target, executor, cache: false };
  }

  return next;
}

function configureProject(tree: Tree, project?: string) {
  const name = project ?? "effect";
  if (!/^(@[a-z0-9._-]+\/)?[a-z0-9_][a-z0-9._-]*$/i.test(name)) {
    throw new Error("Choose an Nx project with a shell-safe name.");
  }

  const current = getProjects(tree).get(name);
  const root = "tools/effect";

  if (current) {
    if (!project && current.root !== root) {
      throw new Error(
        "Project effect already exists. Use --project to select a project explicitly.",
      );
    }
    updateProjectConfiguration(tree, name, { ...current, targets: targets(name, current.targets) });
  } else {
    if (project) throw new Error("Unknown Nx project " + project);
    if (tree.exists(root + "/project.json")) throw new Error("Project path in use: " + root);
    addProjectConfiguration(tree, name, { root, projectType: "library", targets: targets(name) });
  }

  return name;
}

function configurePackage(tree: Tree, project: string) {
  const pkg = readJson<PackageJson>(tree, "package.json");
  const prepare = "nx run " + project + ":prepare --skipSync";

  pkg.devDependencies ??= {};
  pkg.scripts ??= {};

  for (const [name, version] of Object.entries(versions)) {
    if (!pkg.dependencies?.[name] && !pkg.devDependencies[name]) {
      pkg.devDependencies[name] = version;
    }
  }

  if (pkg.scripts.prepare && pkg.scripts.prepare !== prepare) {
    logger.warn(
      "Kept the existing prepare script. Add " + project + ":prepare to your install tasks.",
    );
  } else {
    pkg.scripts.prepare = prepare;
  }

  writeJson(tree, "package.json", pkg);
}

export default function init(tree: Tree, { project, skipInstall }: Options) {
  const name = configureProject(tree, project);
  configureTypeScript(tree);
  configureEditor(tree);
  configurePackage(tree, name);

  if (!skipInstall) return () => installPackagesTask(tree);
}
