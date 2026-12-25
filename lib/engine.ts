import { cardCount, startAccounts, validSplit } from "./accounts";
import {
  type Card,
  type Player,
  type State,
  type View,
  codePattern,
} from "./shared";
export type Room = State & {
  secrets: Record<string, string>;
  hands: Record<string, Card[]>;
  expires: number;
};
export type Action = {
  op: string;
  token: string;
  code: string;
  name?: string;
  qty?: number;
  price?: number;
  payouts?: number[];
  configVersion?: number;
  useCredit?: boolean;
  id?: string;
  turn?: number;
  round?: number;
  ready?: boolean;
  seq?: number;
};
export class Invalid extends Error {}
export function check(v: unknown, msg: string): asserts v {
  if (!v) throw new Invalid(msg);
}
function rnd(n: number) {
  const a = new Uint32Array(1),
    limit = Math.floor(4294967296 / n) * n;
  do crypto.getRandomValues(a);
  while (a[0] >= limit);
  return a[0] % n;
}
function shuffle<T>(a: T[]) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const newCode = () =>
  range(6)
    .map(() => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[rnd(32)])
    .join("");
// One strip covers all ninety numbers. Each column has at least one entry on every card.
export function strip(): Card[] {
  const stacks = range(9).map((i) =>
    shuffle(
      range(i === 0 ? 9 : i === 8 ? 11 : 10).map((k) => (i ? i * 10 : 1) + k),
    ),
  );
  const sizes = range(6).map(() => range(9).map(() => 1)),
    extra = range(6).map(() => 6);
  for (const j of shuffle(range(9))) {
    const order = shuffle(range(6)).sort((a, b) => extra[b] - extra[a]);
    for (const i of order.slice(0, stacks[j].length - 6)) {
      sizes[i][j]++;
      extra[i]--;
    }
  }
  return sizes.map((cols) => {
    const rows = range(3).map(() => Array<number>(9).fill(0)),
      space = [5, 5, 5];
    for (const c of shuffle(range(9))) {
      const idx = shuffle(range(3))
        .sort((a, b) => space[b] - space[a])
        .slice(0, cols[c])
        .sort();
      const nums = stacks[c].splice(0, cols[c]).sort((a, b) => a - b);
      idx.forEach((r, k) => {
        rows[r][c] = nums[k];
        space[r]--;
      });
    }
    return rows;
  });
}
function deal(r: Room) {
  const seen = new Set<string>();
  r.hands = {};
  // Each family member draws from a separate strip so a number can help
  // several people at once even when only two people are playing.
  for (const p of r.players) {
    let pool: Card[] = [];
    r.hands[p.id] = range(p.qty).map(() => {
      for (;;) {
        if (!pool.length) pool = strip();
        const card = pool.pop()!,
          key = card.flat().filter(Boolean).sort().join(",");
        if (!seen.has(key)) {
          seen.add(key);
          return card;
        }
      }
    });
  }
}
export function hit(r: Room, id: string) {
  const idx = r.awards.length,
    drawn = new Set(r.draws);
  if (!r.draws.length || idx >= 5) return null;
  for (const [card, c] of (r.hands[id] || []).entries()) {
    for (const row of idx === 4 ? [c.flat()] : c) {
      const numbers = row.filter((n) => drawn.has(n));
      if (
        numbers.length === (idx === 4 ? 15 : idx + 2) &&
        numbers.includes(r.draws.at(-1)!)
      )
        return { numbers, card };
    }
  }
  return null;
}
const eligible = (r: Room) => r.players.filter((p) => !p.left && hit(r, p.id));
function award(r: Room, id: string, now: number, auto = false) {
  const h = hit(r, id);
  check(h, "Combinazione non valida.");
  if (!r.legacy) r.accounts[id].won += r.payouts[r.awards.length];
  r.awards.push({
    ...h,
    id,
    name: r.players.find((p) => p.id === id)!.name,
    auto,
  });
  r.won = now;
  r.open = r.deadline = 0;
  if (r.awards.length === 5) r.phase = "finished";
}
function resetReady(r: Room) {
  for (const p of r.players) {
    p.ready = false;
    p.useCredit = false;
  }
}
function invalidate(r: Room) {
  resetReady(r);
  if (r.phase === "lobby") {
    r.configured = false;
    r.configVersion++;
  }
}
function resetVote(r: Room) {
  r.voteEnd = 0;
  r.ballot = [];
  for (const p of r.players) p.vote = "";
}
function ballot(r: Room, now: number) {
  const active = r.players.filter((p) => !p.left);
  const candidates = active.filter(
    (p) => !r.ballot.length || r.ballot.includes(p.id),
  );
  const score = (c: Player) => active.filter((p) => p.vote === c.id).length;
  const max = Math.max(...candidates.map(score));
  const tied = candidates.filter((p) => score(p) === max);
  if (!tied.length || !max) {
    resetVote(r);
    return;
  }
  if (tied.length > 1 && !r.ballot.length) {
    resetVote(r);
    r.ballot = tied.map((p) => p.id);
    r.voteEnd = now + 30000;
    return;
  }
  r.cashier = tied[rnd(tied.length)].id;
  r.beat = now;
  resetVote(r);
}
export function tick(r: Room, now: number) {
  // Existing rounds were agreed in virtual tokens. Do not book them as debts.
  if (!r.accounts) {
    Object.assign(r, {
      accounts: {},
      closed: false,
      configVersion: 0,
      configured: false,
      payouts: [],
      legacy: r.phase !== "lobby",
    });
    if (r.phase === "lobby") {
      r.price = 100;
      invalidate(r);
    }
    return true;
  }
  if (r.deadline && now >= r.deadline) {
    const a = eligible(r);
    award(r, a[rnd(a.length)].id, now, true);
    return true;
  }
  if (r.voteEnd && now >= r.voteEnd) {
    ballot(r, now);
    return true;
  }
  return false;
}
function qty(n?: number) {
  check(
    n && Number.isInteger(n) && n >= 1 && n <= 6,
    "Scegli da 1 a 6 cartelle.",
  );
  return n;
}
function add(r: Room, a: Action) {
  check(r.phase === "lobby", "Partita già iniziata. Entra come spettatore.");
  check(r.players.length < 30, "Tavolo pieno.");
  const name =
    typeof a.name === "string" ? a.name.trim().replace(/\s+/g, " ") : "";
  check(
    name && name.length <= 18 && !/[\x00-\x1f<>]/.test(name),
    "Inserisci un nome valido, massimo 18 caratteri.",
  );
  check(
    !r.players.some((p) => p.name.toLowerCase() === name.toLowerCase()) &&
      !Object.values(r.accounts).some(
        (a) => a.name.toLowerCase() === name.toLowerCase(),
      ),
    "Nome già in uso, scegline un altro.",
  );
  const id = crypto.randomUUID();
  r.players.push({
    name,
    id,
    qty: qty(a.qty),
    vote: "",
    ready: false,
    useCredit: false,
    left: false,
  });
  r.secrets[a.token] = id;
  invalidate(r);
  if (!r.owner) r.owner = id;
}
export function create(a: Action, now: number): Room {
  const r: Room = {
    code: newCode(),
    phase: "lobby",
    seq: 0,
    round: 1,
    cashier: "",
    price: 100,
    payouts: [],
    configVersion: 0,
    configured: false,
    accounts: {},
    closed: false,
    players: [],
    owner: "",
    draws: [],
    awards: [],
    open: 0,
    deadline: 0,
    reveal: 0,
    won: 0,
    beat: 0,
    paused: false,
    ballot: [],
    voteEnd: 0,
    secrets: {},
    hands: {},
    expires: now + 86400000,
  };
  add(r, a);
  return r;
}
function remove(r: Room, id: string) {
  r.players = r.players.filter((p) => p.id !== id);
  for (const token of Object.keys(r.secrets))
    if (r.secrets[token] === id) delete r.secrets[token];
  if (r.owner === id) r.owner = r.players[0]?.id || "";
  if (r.cashier === id) r.cashier = "";
  invalidate(r);
  resetVote(r);
}
export function apply(r: Room, a: Action, now: number) {
  const id = r.secrets[a.token],
    p = r.players.find((p) => p.id === id),
    bank = r.cashier === id;
  check(!r.closed, "Sessione conclusa.");
  if (a.op === "join" && !p) {
    add(r, a);
    return;
  }
  if (a.op === "join") return;
  check(p && !p.left, "Non sei al tavolo.");
  check(a.round === r.round, "Partita cambiata, riprova.");
  const lobby = r.phase === "lobby";
  const idle = () =>
    check(!r.deadline && now >= r.reveal, "Attendi la fine del turno.");
  switch (a.op) {
    case "leave":
      if (lobby) remove(r, id);
      else {
        check(
          !r.deadline || !hit(r, id) || eligible(r).length > 1,
          "Attendi la conclusione del premio.",
        );
        p.left = true;
        p.vote = "";
        if (bank) r.cashier = "";
        resetVote(r);
      }
      break;
    case "remove":
      check(
        lobby &&
          (bank || id === r.owner) &&
          a.id !== id &&
          r.players.some((q) => q.id === a.id && !q.ready),
        "Puoi rimuovere solo chi non è pronto.",
      );
      remove(r, a.id!);
      break;
    case "beat":
      check(bank, "Cassiere cambiato.");
      r.beat = now;
      break;
    case "replace":
      check(
        r.cashier && now - r.beat >= 30000 && r.phase !== "finished",
        "Il cassiere è ancora connesso.",
      );
      r.cashier = "";
      resetVote(r);
      invalidate(r);
      break;
    case "vote":
      check(
        !r.cashier &&
          r.phase !== "finished" &&
          r.players.filter((q) => !q.left).length >= (lobby ? 2 : 1) &&
          r.players.some((q) => q.id === a.id && !q.left) &&
          (!r.ballot.length || r.ballot.includes(a.id!)),
        "Votazione non disponibile.",
      );
      p.vote = a.id!;
      r.voteEnd ||= now + 30000;
      if (r.players.every((q) => q.left || q.vote)) ballot(r, now);
      break;
    case "qty":
      check(lobby, "Partita già iniziata.");
      if (p.qty !== qty(a.qty)) {
        p.qty = a.qty!;
        invalidate(r);
      }
      break;
    case "configure": {
      check(
        lobby && bank,
        "Solo il cassiere può impostare i premi prima del via.",
      );
      check(
        a.configVersion === r.configVersion,
        "La sala è cambiata. Verifica di nuovo i premi.",
      );
      const price = a.price;
      check(
        price && Number.isSafeInteger(price) && price >= 1 && price <= 99999,
        "Prezzo non valido.",
      );
      check(
        validSplit(a.payouts, cardCount(r) * price),
        "Ripartisci l’intero montepremi tra i cinque premi.",
      );
      r.payouts = [...a.payouts];
      r.price = price;
      r.configured = true;
      r.configVersion++;
      resetReady(r);
      break;
    }
    case "ready":
      check(
        lobby &&
          r.cashier &&
          r.configured &&
          a.configVersion === r.configVersion &&
          a.qty === p.qty,
        "Controlla il costo e i premi aggiornati e conferma di nuovo.",
      );
      p.ready = a.ready === true;
      p.useCredit = p.ready && a.useCredit === true;
      break;
    case "start":
      check(
        lobby &&
          bank &&
          r.configured &&
          a.configVersion === r.configVersion &&
          validSplit(r.payouts, cardCount(r) * r.price) &&
          r.players.length >= 2 &&
          r.players.every((p) => p.ready),
        "Attendi che tutti siano pronti.",
      );
      deal(r);
      startAccounts(r);
      r.phase = "play";
      r.beat = now;
      break;
    case "pause":
      check(
        bank && r.phase === "play",
        "Solo il cassiere può mettere in pausa.",
      );
      idle();
      r.paused = !!a.ready;
      break;
    case "draw": {
      check(
        bank &&
          r.phase === "play" &&
          !r.paused &&
          a.turn === r.draws.length &&
          now >= r.won + 2000,
        "Estrazione non disponibile.",
      );
      idle();
      const remaining = range(90)
        .map((n) => n + 1)
        .filter((n) => !r.draws.includes(n));
      check(remaining.length, "Numeri esauriti.");
      r.draws.push(remaining[rnd(remaining.length)]);
      r.reveal = now + 2300;
      r.beat = now;
      if (eligible(r).length) {
        r.open = r.reveal + 400;
        r.deadline = r.open + 12000;
      }
      break;
    }
    case "claim":
      check(
        r.deadline &&
          a.turn === r.draws.length &&
          now >= r.open &&
          now < r.deadline,
        "Premio non disponibile.",
      );
      award(r, id, now);
      break;
    case "close":
      check(
        (bank || r.owner === id) &&
          Object.keys(r.accounts).length > 0 &&
          r.phase !== "play",
        "Solo il cassiere o il creatore può chiudere tra due partite.",
      );
      r.closed = true;
      r.voteEnd = 0;
      break;
    case "again":
      check(r.phase === "finished", "Partita ancora in corso.");
      for (const q of r.players) if (q.left) remove(r, q.id);
      r.round++;
      if (r.legacy) r.price = 100;
      r.legacy = false;
      r.phase = "lobby";
      r.hands = {};
      r.draws = [];
      r.awards = [];
      r.cashier = "";
      r.reveal = r.won = r.beat = 0;
      resetVote(r);
      invalidate(r);
      break;
    default:
      throw new Invalid("Comando sconosciuto.");
  }
}
export function view(room: Room, token: string): View {
  const { secrets, hands, expires, ...r } = room;
  const me = secrets[token] || "",
    h = r.open ? hit(room, me) : null;
  return {
    ...r,
    me,
    accounts: me ? r.accounts : {},
    cards: hands[me] || [],
    eligible: !!h,
    hit: h?.numbers || [],
    target: h?.card ?? -1,
  };
}
export function validate(a: Action) {
  check(
    typeof a?.token === "string" && /^[a-f0-9-]{36}$/.test(a.token),
    "Sessione non valida.",
  );
  check(
    a.op === "create" ||
      (typeof a.code === "string" && codePattern.test(a.code)),
    "Verifica il codice del tavolo.",
  );
}
