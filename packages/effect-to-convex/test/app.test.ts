import assert from "node:assert/strict";
import test from "node:test";

import { example, modes } from "../examples/app.ts";

for (const [mode, validators] of Object.entries(modes)) {
  void test(`${mode} accepts strings or omission, validates before decoding and re-encodes`, async () => {
    const { api, createTest } = example(validators);
    const t = createTest();
    const { list, save, exportPage } = api.inventory;

    assert.deepEqual(await t.query(list, {}), { limit: 25 });
    assert.deepEqual(await t.query(list, { limit: "7" }), { limit: 7 });
    // @ts-expect-error send a malformed wire representation
    await assert.rejects(t.query(list, { limit: 7 }), /Validator error/);
    await assert.rejects(t.query(list, { limit: "oops" }), /integer/);
    await assert.rejects(t.query(list, { limit: "0" }), /greater|positive|>/);
    assert.deepEqual(await t.action(exportPage, {}), { limit: "25" });

    const id = await t.mutation(save, { limit: "9" });

    assert.equal((await t.run((ctx) => ctx.db.get("pages", id)))?.limit, 9);
    await assert.rejects(
      // @ts-expect-error the stored value must be numeric
      t.run((ctx) => ctx.db.insert("pages", { limit: "9" })),
      /Validator error/,
    );
    await assert.rejects(
      // @ts-expect-error decoded defaults are required
      t.run((ctx) => ctx.db.insert("pages", {})),
      /Validator error/,
    );
  });

  void test(`${mode} distinguishes untouched, assigned and cleared, rejects wrong table`, async () => {
    const { api, createTest } = example(validators);
    const t = createTest();
    const item = await t.run((ctx) => ctx.db.insert("items", {}));
    const owner = await t.run((ctx) => ctx.db.insert("members", { name: "Sample" }));
    const read = () => t.run((ctx) => ctx.db.get("items", item));
    const assign = api.inventory.assign;

    await t.mutation(assign, { item, owner });
    await t.mutation(assign, { item });

    assert.equal((await read())?.owner, owner);
    await assert.rejects(
      // @ts-expect-error exercise wrong-table argument validation
      t.mutation(assign, { item, owner: item }),
      /Validator error: Expected one of id, null/,
    );
    assert.equal((await read())?.owner, owner);

    await t.mutation(assign, { item, owner: null });

    assert.equal((await read())?.owner, null);
  });

  void test(`${mode} round-trips floats, int64s, bytes, arrays and records`, async () => {
    const { api, createTest } = example(validators);
    const t = createTest();

    for (const score of [NaN, Infinity, -Infinity, -0, 0.25]) {
      for (const count of [-(2n ** 63n), 2n ** 63n - 1n]) {
        const data = {
          score,
          count,
          index: 7n,
          active: true,
          bytes: new Uint8Array([1, 2]).buffer,
          state: "b",
          tags: { a: [false, true] as boolean[] },
        } as const;

        assert.deepEqual(await t.query(api.inventory.echo, { data }), data);
      }
    }
  });
}
