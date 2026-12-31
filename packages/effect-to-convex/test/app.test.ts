import { assert, expect, it } from "@effect/vitest";

import { example, modes } from "../examples/app.ts";

for (const [mode, validators] of Object.entries(modes)) {
  it(`${mode} accepts strings or omission, validates before decoding and re-encodes`, async () => {
    const { api, createTest } = example(validators);
    const t = createTest();
    const { list, save, exportPage } = api.inventory;

    expect(await t.query(list, {})).toStrictEqual({ limit: 25 });
    expect(await t.query(list, { limit: "7" })).toStrictEqual({ limit: 7 });
    // @ts-expect-error send a malformed wire representation
    await expect(t.query(list, { limit: 7 })).rejects.toThrow(/Validator error/);
    await expect(t.query(list, { limit: "oops" })).rejects.toThrow(/integer/);
    await expect(t.query(list, { limit: "0" })).rejects.toThrow(/greater|positive|>/);
    expect(await t.action(exportPage, {})).toStrictEqual({ limit: "25" });

    const id = await t.mutation(save, { limit: "9" });

    assert.strictEqual((await t.run((ctx) => ctx.db.get("pages", id)))?.limit, 9);
    await expect(
      // @ts-expect-error the stored value must be numeric
      t.run((ctx) => ctx.db.insert("pages", { limit: "9" })),
    ).rejects.toThrow(/Validator error/);
    await expect(
      // @ts-expect-error decoded defaults are required
      t.run((ctx) => ctx.db.insert("pages", {})),
    ).rejects.toThrow(/Validator error/);
  });

  it(`${mode} distinguishes untouched, assigned and cleared, rejects wrong table`, async () => {
    const { api, createTest } = example(validators);
    const t = createTest();
    const item = await t.run((ctx) => ctx.db.insert("items", {}));
    const owner = await t.run((ctx) => ctx.db.insert("members", { name: "Sample" }));
    const read = () => t.run((ctx) => ctx.db.get("items", item));
    const assign = api.inventory.assign;

    await t.mutation(assign, { item, owner });
    await t.mutation(assign, { item });

    assert.strictEqual((await read())?.owner, owner);
    await expect(
      // @ts-expect-error exercise wrong-table argument validation
      t.mutation(assign, { item, owner: item }),
    ).rejects.toThrow(/Validator error: Expected one of id, null/);
    assert.strictEqual((await read())?.owner, owner);

    await t.mutation(assign, { item, owner: null });

    assert.strictEqual((await read())?.owner, null);
  });

  it(`${mode} round-trips floats, int64s, bytes, arrays and records`, async () => {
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

        expect(await t.query(api.inventory.echo, { data })).toStrictEqual(data);
      }
    }
  });
}
