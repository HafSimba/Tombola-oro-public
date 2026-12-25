import { shares, type State } from "./shared";
export type Account = {
  id: string;
  name: string;
  spent: number;
  won: number;
  used: number;
};
export function emptyAccount(id: string, name: string): Account {
  return { id, name, spent: 0, won: 0, used: 0 };
}
export const credit = (a: Account) => a.won - a.used;
export const net = (a: Account) => a.won - a.spent;
export const points = (n: number) => n.toLocaleString("it-IT") + " pt";
const euros = new Intl.NumberFormat("it-IT", {
  style: "currency",
  currency: "EUR",
});
export const euro = (n: number) => euros.format(n / 100);
export const cardCount = (r: State) => r.players.reduce((n, p) => n + p.qty, 0);
export function parsePrice(raw: string) {
  const m = /^(\d{1,3})(?:[,.](\d{1,2}))?$/.exec(raw.trim());
  return m ? Number(m[1]) * 100 + Number((m[2] || "").padEnd(2, "0")) : 0;
}
// Keep the split exact, including small pots and odd cents.
export function suggested(total: number) {
  if (total < 5) return [0, 0, 0, 0, total];
  const values = shares
    .slice(0, 4)
    .map((n) => Math.max(1, Math.floor((total * n) / 100)));
  return [...values, total - values.reduce((a, b) => a + b, 0)];
}
export function validSplit(values: unknown, total: number): values is number[] {
  return (
    Array.isArray(values) &&
    values.length === 5 &&
    values.every((x) => Number.isSafeInteger(x) && x >= 1 && x <= total) &&
    values.reduce((sum, v) => sum + v, 0) === total
  );
}
export function startAccounts(r: State) {
  for (const p of r.players) {
    const a = (r.accounts[p.id] ??= emptyAccount(p.id, p.name));
    const cost = p.qty * r.price;
    a.used += p.useCredit ? Math.min(cost, credit(a)) : 0;
    a.spent += cost;
  }
}
export type Transfer = { from: Account; to: Account; amount: number };
export function settlements(accounts: Account[]): Transfer[] {
  const byAmount = (a: { amount: number }, b: { amount: number }) =>
    b.amount - a.amount;
  const balances = accounts.map((person) => ({
    person,
    amount: Math.abs(net(person)),
  }));
  const owes = balances.filter((b) => net(b.person) < 0).sort(byAmount);
  const gets = balances.filter((b) => net(b.person) > 0).sort(byAmount);
  const transfers: Transfer[] = [];
  let i = 0,
    j = 0;
  while (i < owes.length && j < gets.length) {
    const d = owes[i],
      c = gets[j],
      amount = Math.min(d.amount, c.amount);
    transfers.push({ from: d.person, to: c.person, amount });
    d.amount -= amount;
    c.amount -= amount;
    if (!d.amount) i++;
    if (!c.amount) j++;
  }
  if (i !== owes.length || j !== gets.length)
    throw Error("Montepremi ancora da assegnare");
  return transfers;
}
