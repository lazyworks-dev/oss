import { build } from "rolldown"

// Ship readable ESM. The consuming application chooses its own minification.
await build({
  input: "src/index.ts",
  platform: "neutral",
  external: /^effect(?:\/|$)/,
  transform: { target: "es2022" },
  output: { dir: "dist", cleanDir: true, format: "esm" }
})
