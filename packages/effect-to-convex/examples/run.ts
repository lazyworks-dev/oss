import { example, modes } from "./app.ts";

for (const [mode, validators] of Object.entries(modes)) {
  const { api, createTest } = example(validators);
  const t = createTest();
  const page = await t.query(api.inventory.list, {});
  const id = await t.mutation(api.inventory.save, { limit: "12" });
  const saved = await t.run((ctx) => ctx.db.get("pages", id));
  const wire = await t.action(api.inventory.exportPage, { limit: "7" });
  console.log(mode, { page, savedLimit: saved?.limit, wire });
}
