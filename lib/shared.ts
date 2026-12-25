import type { Account } from "./accounts";
export const prizes = ["Ambo", "Terno", "Quaterna", "Cinquina", "Tombola"];
export const shares = [10, 15, 20, 25, 30];
export type Card = number[][];
export type Player = {
  name: string;
  id: string;
  vote: string;
  qty: number;
  ready: boolean;
  useCredit: boolean;
  left: boolean;
};
export type Award = {
  id: string;
  name: string;
  numbers: number[];
  auto: boolean;
  card: number;
};
export type State = {
  code: string;
  seq: number;
  phase: "lobby" | "play" | "finished";
  players: Player[];
  cashier: string;
  owner: string;
  price: number;
  payouts: number[];
  configVersion: number;
  configured: boolean;
  accounts: Record<string, Account>;
  closed: boolean;
  legacy?: boolean;
  round: number;
  draws: number[];
  awards: Award[];
  paused: boolean;
  beat: number;
  ballot: string[];
  voteEnd: number;
  reveal: number;
  open: number;
  deadline: number;
  won: number;
};
export type View = State & {
  me: string;
  cards: Card[];
  eligible: boolean;
  hit: number[];
  target: number;
};
export function money(n: number) {
  return (Math.round(n * 100) / 100).toLocaleString("it-IT", {
    maximumFractionDigits: 2,
  });
}
export function pot(s: State) {
  return s.players.reduce((a, p) => a + p.qty, 0) * s.price;
}
export const codePattern = /^[A-HJ-NP-Z2-9]{6}$/;
