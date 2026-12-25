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
import {
  suggested,
  net,
  credit,
  settlements,
  parsePrice,
  validSplit,
} from "../lib/accounts";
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
        configVersion: r.configVersion,
        ...fields,
      },
      time,
    );
  }
  for (let i = 1; i < n; i++) act(i, "join", { name: "P" + i, qty: q });
  function configure(price = 10, payouts = suggested(price * n * q)) {
    act(0, "configure", { price, payouts });
  }
  return { tokens, r, act, configure };
}
test("Voto, ballottaggio, cambio prezzo e sostituzione", () => {
  const { act, r, configure } = table(2, 1);
  act(0, "vote", { id: r.players[0].id });
  act(1, "vote", { id: r.players[1].id });
  assert.equal(r.ballot.length, 2);
  for (let i = 0; i < 2; i++) act(i, "vote", { id: r.players[0].id });
  configure();
  act(0, "ready", { qty: 1, turn: 2, price: 10, ready: true });
  assert.throws(() =>
    act(1, "configure", { price: 11, payouts: suggested(22) }),
  );
  configure(11);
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
    const { act, r, tokens, configure } = table(n, q);
    for (let i = 0; i < n; i++) act(i, "vote", { id: r.players[0].id });
    configure();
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
    const accounts = Object.values(r.accounts);
    assert.equal(
      accounts.reduce((a, b) => a + net(b), 0),
      0,
    );
    const payments = settlements(accounts);
    for (const a of accounts) {
      assert.equal(
        payments.reduce(
          (v, t) => v + (t.to === a ? t.amount : t.from === a ? -t.amount : 0),
          0,
        ),
        net(a),
      );
    }
    act(1, "again");
    assert.equal(r.phase, "lobby");
    assert.equal(r.awards.length, 0);
  }
});
test("Un solo vincitore quando due giocatori hanno lo stesso ambo", () => {
  const { act, r, configure } = table(2, 1);
  for (let i = 0; i < 2; i++) act(i, "vote", { id: r.players[0].id });
  configure();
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
test("Prezzi, centesimi e ripartizione esatta anche con importi dispari", () => {
  assert.equal(parsePrice("0,35"), 35);
  assert.equal(parsePrice("2.7"), 270);
  assert.equal(parsePrice("0,005"), 0);
  assert.equal(parsePrice("-1"), 0);
  for (let i = 5; i < 2000; i++) assert.ok(validSplit(suggested(i), i));
});
test("Il cassiere conferma i premi prima del via, anche dopo cambi di quantità", () => {
  const { act, r, configure } = table(2, 1);
  for (let i = 0; i < 2; i++) act(i, "vote", { id: r.players[0].id });
  assert.throws(() => act(0, "ready", { ready: true, qty: 1 }));
  for (const bad of [
    [1, 2, 3, 4],
    [0, 2, 3, 4, 191],
    [1, 1, 1, 1, 1],
    [1.5, 2.5, 6, 40, 150],
    [-1, 1, 1, 1, 198],
  ]) {
    assert.throws(() => configure(100, bad));
  }
  configure(100);
  const version = r.configVersion;
  act(0, "ready", { ready: true, qty: 1 });
  configure(100, [10, 20, 30, 40, 100]);
  assert.equal(r.players[0].ready, false);
  assert.throws(() =>
    act(1, "ready", { ready: true, qty: 1, configVersion: version }),
  );
  act(1, "qty", { qty: 2 });
  assert.equal(r.configured, false);
  assert.throws(() => act(1, "ready", { ready: true, qty: 2 }));
});
test("Due partite, riuso parziale e totale, uscita e chiusura senza doppio addebito", () => {
  const { r, act, configure, tokens } = table(3, 1);
  const ids = r.players.map((p) => p.id);
  const values = [10, 20, 30, 40, 200];
  const start = (price: number, payouts: number[]) => {
    for (let i = 0; i < 3; i++) act(i, "vote", { id: ids[0] });
    configure(price, payouts);
    for (let i = 0; i < 3; i++)
      act(i, "ready", {
        qty: r.players[i].qty,
        ready: true,
        useCredit: i !== 2,
      });
    act(0, "start");
    assert.throws(() => act(0, "start"));
    assert.throws(() => configure(100));
    assert.throws(() => act(0, "close"));
  };
  function finish(winners: number[]) {
    for (let i = 0; i < 5; i++) {
      const j = winners[i],
        c = r.hands[ids[j]][0];
      r.draws =
        i === 4
          ? c.flat().filter(Boolean)
          : c[0].filter(Boolean).slice(0, i + 2);
      r.open = 20000;
      r.deadline = 32000;
      act(j, "claim", {}, 20001);
      assert.throws(() => act(j, "claim", {}, 20002));
    }
  }
  start(100, values);
  finish([0, 1, 1, 2, 0]);
  const [a, b, c] = ids.map((id) => r.accounts[id]);
  assert.deepEqual([a.won, b.won, c.won], [210, 50, 40]);
  act(0, "again");
  assert.equal(r.configured, false);
  act(0, "qty", { qty: 2 });
  start(100, [20, 30, 50, 100, 200]);
  assert.deepEqual([a.used, b.used, c.used], [200, 50, 0]);
  assert.deepEqual([credit(a), credit(b), credit(c)], [10, 0, 40]);
  finish([2, 2, 2, 2, 2]);
  assert.deepEqual([net(a), net(b), net(c)], [-90, -150, 240]);
  act(0, "again");
  act(2, "leave");
  assert.equal(Object.keys(view(r, "").accounts).length, 0);
  assert.equal(view(r, tokens[0]).accounts[c.id].won, 440);
  assert.deepEqual(settlements(Object.values(r.accounts)), [
    { from: b, to: c, amount: 150 },
    { from: a, to: c, amount: 90 },
  ]);
  assert.throws(() => act(1, "close"));
  act(0, "close");
  assert.equal(r.closed, true);
  assert.throws(() => act(0, "again"));
  assert.throws(() => act(1, "qty", { qty: 3 }));
});
