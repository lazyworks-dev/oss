import { readJson, type Tree } from "@nx/devkit";
import { applyEdits, modify } from "jsonc-parser";

import {
  type EditorSettings,
  editorSettings,
  languageService,
  sdk,
} from "../../internal/config.js";

type Change = readonly [path: Array<string | number>, value: unknown];

function update(tree: Tree, file: string, changes: Change[]) {
  const original = tree.read(file, "utf-8") ?? "{}\n";
  let content = original;
  const formattingOptions = { insertSpaces: true, tabSize: 2 };

  for (const [path, value] of changes) {
    content = applyEdits(content, modify(content, path, value, { formattingOptions }));
  }

  if (content !== original) tree.write(file, content);
}

export function configureEditor(tree: Tree) {
  const current = tree.exists(editorSettings) ? readJson<EditorSettings>(tree, editorSettings) : {};
  const configured = current["js/ts.tsdk.path"];

  if (configured && configured !== sdk) {
    throw new Error(
      "An editor SDK is already configured at " +
        configured +
        ". Review js/ts.tsdk.path before running init.",
    );
  }

  if (current["js/ts.experimental.useTsgo"] === false) {
    throw new Error(
      "TypeScript 7 is disabled in " + editorSettings + ". Enable it before running init.",
    );
  }

  const locations = current["js/ts.tsdk.additionalLocations"] ?? [];
  const changes: Change[] = [];

  if (!configured) changes.push([["js/ts.tsdk.path"], sdk]);
  if (!locations.includes(sdk)) {
    changes.push([["js/ts.tsdk.additionalLocations"], [...locations, sdk]]);
  }

  if (!current["js/ts.experimental.useTsgo"]) changes.push([["js/ts.experimental.useTsgo"], true]);
  if (current["js/ts.tsdk.promptToUseWorkspaceVersion"] === undefined) {
    changes.push([["js/ts.tsdk.promptToUseWorkspaceVersion"], true]);
  }

  update(tree, editorSettings, changes);
}

interface Config {
  compilerOptions?: { plugins?: Array<{ name: string }> };
}

export function configureTypeScript(tree: Tree) {
  const file = tree.exists("tsconfig.base.json") ? "tsconfig.base.json" : "tsconfig.json";
  const current = tree.exists(file) ? readJson<Config>(tree, file) : {};
  const plugins = current.compilerOptions?.plugins;
  if (plugins?.some(({ name }) => name === languageService)) return;

  const plugin = { name: languageService };
  const path = ["compilerOptions", "plugins"];
  const change: Change = plugins ? [[...path, -1], plugin] : [path, [plugin]];
  update(tree, file, [change]);
}
