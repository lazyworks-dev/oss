import { defineConfig } from "tsdown";

const entries = ["src/index.ts", "src/server.ts", "src/react.ts", "src/codegen.ts"];

export default defineConfig({
  entry: [...entries, "src/cli.ts"],
  tsconfig: "./tsconfig.build.json",
  format: "esm",
  platform: "neutral",
  deps: { neverBundle: [/^node:/] },
  target: "es2023",
  fixedExtension: false,
  hash: false,
  clean: true,
  dts: { generator: "oxc", entry: entries },
});
