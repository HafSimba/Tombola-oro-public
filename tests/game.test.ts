import { test } from "node:test";
import assert from "node:assert/strict";
import {
  apply,
  create,
  hit,
  strip,
  tick,
  view,
  type Action,
} from "../lib/engine";
import { pot, shares } from "../lib/shared";
import { smorfia } from "../lib/smorfia";
test("Strisce da sei cartelle e decine corrette", () => {
  for (let i = 0; i < 500; i++) {
    const all = strip();
    assert.deepEqual(
      all
        .flat(2)
        .filter(Boolean)
        .sort((a, b) => a - b),
      Array.from({ length: 90 }, (_, j) => j + 1),
    );
    for (const card of all) {
      for (const row of card) assert.equal(row.filter(Boolean).length, 5);
      for (let j = 0; j < 9; j++) {
        const column = card.map((row) => row[j]).filter(Boolean);
        assert.ok(column.length);
        assert.deepEqual(
          column,
          [...column].sort((a, b) => a - b),
        );
        for (const n of column)
          assert.equal(Math.min(Math.floor(n / 10), 8), j);
      }
    }
  }
  assert.equal(smorfia.length, 90);
});
function table(n: number, q: number) {
  const tokens = Array.from({ length: n }, () => crypto.randomUUID());
  const r = create(
    { op: "create", token: tokens[0], name: "P0", qty: q, code: "" },
    1000,
  );
  function act(
    i: number,
    op: string,
    fields: Partial<Action> = {},
    time = 10000,
  ) {
    apply(
      r,
      {
        token: tokens[i],
        op,
        code: r.code,
        turn: r.draws.length,
        round: r.round,
        ...fields,
      },
      time,
    );
  }
  for (let i = 1; i < n; i++) act(i, "join", { name: "P" + i, qty: q });
  return { tokens, r, act };
}
test("Voto, ballottaggio, cambio prezzo e sostituzione", () => {
  const { act, r } = table(2, 1);
  act(0, "vote", { id: r.players[0].id });
  act(1, "vote", { id: r.players[1].id });
  assert.equal(r.ballot.length, 2);
  for (let i = 0; i < 2; i++) act(i, "vote", { id: r.players[0].id });
  act(0, "ready", { qty: 1, turn: 2, price: 10, ready: true });
  assert.throws(() => act(1, "price", { price: 11 }));
  act(0, "price", { price: 11 });
  assert.equal(r.players[0].ready, false);
  assert.throws(() => act(0, "start"));
  assert.throws(() => act(1, "replace"));
  act(1, "replace", {}, 42000);
  assert.equal(r.cashier, "");
});
test("Partite complete con 2–30 giocatori, 1–6 cartelle, timeout e premi simultanei", () => {
  for (let k = 0; k < 40; k++) {
    const n = k % 2 ? 30 : 2,
      q = (k % 6) + 1;
    const { act, r, tokens } = table(n, q);
    for (let i = 0; i < n; i++) act(i, "vote", { id: r.players[0].id });
    for (let i = 0; i < n; i++)
      act(i, "ready", { qty: q, turn: n * q, price: 10, ready: true });
    act(0, "start");
    assert.equal(pot(r), 10 * n * q);
    assert.equal(
      shares.reduce((a, b) => a + b),
      100,
    );
    assert.throws(() => act(1, "draw"));
    assert.equal(view(r, tokens[0]).cards.length, q);
    assert.equal(view(r, "").cards.length, 0);
    assert.ok(!JSON.stringify(view(r, tokens[0])).includes(tokens[1]));
    let time = 20000;
    while (r.phase === "play") {
      act(0, "draw", {}, time);
      assert.throws(() => act(0, "draw", {}, time));
      assert.equal(new Set(r.draws).size, r.draws.length);
      if (r.open) {
        const candidates = r.players
          .map((p, i) => (hit(r, p.id) ? i : -1))
          .filter((i) => i >= 0);
        assert.throws(() => act(candidates[0], "claim", {}, time));
        const t = r.open;
        if (k % 3 === 0) {
          assert.ok(tick(r, r.deadline));
          assert.ok(r.awards.at(-1)?.auto);
        } else act(candidates[0], "claim", {}, t + 10);
        assert.throws(() => act(candidates.at(-1)!, "claim", {}, t + 20));
      }
      time += 20000;
    }
    assert.equal(r.awards.length, 5);
    assert.equal(r.phase, "finished");
    act(1, "again");
    assert.equal(r.phase, "lobby");
    assert.equal(r.awards.length, 0);
  }
});
test("Un solo vincitore quando due giocatori hanno lo stesso ambo", () => {
  const { act, r } = table(2, 1);
  for (let i = 0; i < 2; i++) act(i, "vote", { id: r.players[0].id });
  for (let i = 0; i < 2; i++)
    act(i, "ready", { qty: 1, turn: 2, price: 10, ready: true });
  act(0, "start");
  r.hands[r.players[0].id][0][0] = [7, 0, 21, 0, 42, 0, 62, 0, 88];
  r.hands[r.players[1].id][0][0] = [0, 12, 0, 0, 42, 54, 0, 74, 90];
  r.draws = [7, 12, 42];
  r.open = 15000;
  r.deadline = 27000;
  assert.ok(r.players.every((p) => hit(r, p.id)));
  act(1, "claim", {}, 15001);
  assert.throws(() => act(0, "claim", {}, 15001));
  assert.equal(r.awards.length, 1);
  assert.equal(r.awards[0].name, "P1");
});
