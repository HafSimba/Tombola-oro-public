import { useState } from "react";
import {
  ArrowRight,
  Check,
  Coins,
  Copy,
  Pencil,
  RotateCw,
  Wallet,
} from "lucide-react";
import {
  type View,
  type Player,
  prizes,
  pot,
  shares,
  money,
} from "../lib/shared";
import {
  cardCount,
  credit,
  emptyAccount,
  euro,
  net,
  parsePrice,
  points,
  settlements,
  suggested,
  validSplit,
} from "../lib/accounts";
import type { Action } from "../lib/engine";

export function prizeLabel(r: View, i: number) {
  if (r.legacy) return money((pot(r) * shares[i]) / 100) + " gettoni";
  return points(r.payouts[i]);
}

type Props = {
  r: View;
  busy: boolean;
  send: (op: string, data?: Partial<Action>) => Promise<void>;
};
function Editor({ r, send, busy, cancel }: Props & { cancel: () => void }) {
  const count = cardCount(r);
  const [price, setPrice] = useState(
    (r.price / 100).toFixed(2).replace(".", ","),
  );
  const [custom, setCustom] = useState<string[] | null>(
    validSplit(r.payouts, pot(r)) ? r.payouts.map(String) : null,
  );
  const cents = parsePrice(price),
    total = count * cents;
  const fields = custom ?? suggested(total).map(String);
  const split = fields.map(Number);
  const remaining = total - split.reduce((a, b) => a + b, 0);
  const valid = validSplit(split, total);
  const issue = !cents
    ? "Inserisci un prezzo da 0,01 a 999,99 €."
    : total < 5
      ? "Servono almeno 5 punti in totale."
      : split.some((v) => !v)
        ? "Assegna almeno un punto a ogni premio."
        : remaining > 0
          ? "Da assegnare · " + points(remaining)
          : remaining < 0
            ? "In eccesso · " + points(-remaining)
            : "Tutto il montepremi è assegnato";
  const rest = split[4] + remaining;
  return (
    <div className="editor">
      <h3>Prezzo e premi</h3>
      <label className="row">
        Prezzo per cartella (€)
        <input
          inputMode="decimal"
          maxLength={6}
          value={price}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            setPrice(e.target.value);
          }}
        />
      </label>
      <div className="pot">
        <Coins />
        <div className="grow">
          <b>{points(total)}</b>
          <small>
            {count} cartelle · {euro(total)}
          </small>
        </div>
        <small>100 pt = 1 €</small>
      </div>
      <div className="row">
        <b>Premi in punti</b>
        <button className="text" onClick={() => setCustom(null)}>
          <RotateCw />
          Automatici
        </button>
      </div>
      {prizes.map((p, i) => (
        <label className="row" key={p}>
          <span className="grow">{p}</span>
          <small>{euro(split[i])}</small>
          <input
            inputMode="numeric"
            aria-label={p + " in punti"}
            value={fields[i]}
            maxLength={8}
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              const v = e.target.value;
              if (/^\d*$/.test(v))
                setCustom(fields.map((n, k) => (i === k ? v : n)));
            }}
          />
        </label>
      ))}
      <div role="status" className={valid ? "ok" : "amber"}>
        {issue}
      </div>
      {remaining !== 0 && rest > 0 && (
        <button
          className="pill"
          onClick={() => setCustom([...fields.slice(0, 4), String(rest)])}
        >
          Assegna il resto alla tombola · {points(rest)}
        </button>
      )}
      <button
        className="gold"
        disabled={busy || !valid}
        onClick={() => send("configure", { price: cents, payouts: split })}
      >
        Conferma prezzo e premi
      </button>
      {r.configured && (
        <button className="text" onClick={cancel}>
          Annulla
        </button>
      )}
    </div>
  );
}

export function Terms({ r, busy, send, player }: Props & { player: Player }) {
  const [edit, editing] = useState(false);
  const [useCredit, setUseCredit] = useState(true);
  const bank = r.cashier === player.id,
    cashier = r.players.find((p) => p.id === r.cashier);
  const account = r.accounts[player.id];
  const balance = account ? credit(account) : 0;
  const cost = player.qty * r.price,
    spend = Math.min(cost, balance);
  const using = player.ready ? player.useCredit : useCredit;
  if (bank && (!r.configured || edit))
    return (
      <Editor r={r} send={send} busy={busy} cancel={() => editing(false)} />
    );
  if (!r.configured)
    return (
      <p className="center">{cashier?.name} sta impostando prezzo e premi.</p>
    );
  return (
    <>
      <div className="row">
        <span>Prezzo per cartella</span>
        <strong>{euro(r.price)}</strong>
      </div>
      <div className="pot">
        <Coins />
        <b className="grow">Montepremi</b>
        <strong>
          {points(pot(r))} · {euro(pot(r))}
        </strong>
      </div>
      <div className="breakdown">
        {prizes.map((p, i) => (
          <div className="row" key={p}>
            <span className="grow">{p}</span>
            <b>{points(r.payouts[i])}</b>
            <small>{euro(r.payouts[i])}</small>
          </div>
        ))}
      </div>
      {bank && (
        <button className="pill" onClick={() => editing(true)}>
          <Pencil size={15} />
          Modifica prezzo e premi
        </button>
      )}
      <div className="row line">
        <span>Costo delle tue cartelle</span>
        <b>{euro(cost)}</b>
      </div>
      {balance > 0 && (
        <label className="pay">
          <input
            type="checkbox"
            checked={using}
            disabled={player.ready || busy}
            onChange={(e) => setUseCredit(e.target.checked)}
          />
          <span>
            Usa {points(spend)} dal portafoglio
            <small>Disponibili · {points(balance)}</small>
          </span>
        </label>
      )}
      <div className="row">
        <b>Nuova spesa</b>
        <strong>{euro(cost - (using ? spend : 0))}</strong>
      </div>
      <button
        className={player.ready ? "outline" : "gold"}
        disabled={busy}
        onClick={() =>
          send("ready", {
            ready: !player.ready,
            qty: player.qty,
            useCredit: using && balance > 0,
          })
        }
      >
        <Check />
        {player.ready ? "Pronto · Annulla" : "Sono pronto"}
      </button>
      {bank ? (
        <button
          className="red"
          disabled={
            busy || r.players.length < 2 || !r.players.every((p) => p.ready)
          }
          onClick={() => send("start")}
        >
          Inizia partita
        </button>
      ) : (
        <p className="center">{cashier?.name} avvierà la partita.</p>
      )}
    </>
  );
}

export function Accounts({
  r,
  toast,
}: {
  r: View;
  toast: (s: string) => void;
}) {
  const people = Object.values(r.accounts);
  const mine = r.accounts[r.me] ?? emptyAccount(r.me, "");
  const settled = r.phase !== "play";
  const transfers = settled ? settlements(people) : [];
  const summary = [
    "Tombola d’Oro · " + r.code,
    r.closed ? "Conti finali" : "Conti parziali",
    ...people.map(
      (p) =>
        p.name +
        " · spese " +
        euro(p.spent) +
        " · vincite " +
        euro(p.won) +
        " · saldo " +
        euro(net(p)),
    ),
    ...transfers.map(
      (t) => t.from.name + " → " + t.to.name + " · " + euro(t.amount),
    ),
  ].join("\n");
  return (
    <>
      <div className="balance">
        <Wallet />
        <div>
          <small>{r.closed ? "Credito residuo" : "Punti disponibili"}</small>
          <h2>{points(credit(mine))}</h2>
          <b>{euro(credit(mine))}</b>
        </div>
      </div>
      <div className="breakdown">
        <div className="row">
          <span>Cartelle acquistate</span>
          <b>{euro(mine.spent)}</b>
        </div>
        <div className="row">
          <span>Vincite totali</span>
          <b>{points(mine.won)}</b>
        </div>
        <div className="row">
          <span>Punti riutilizzati</span>
          <b>{points(mine.used)}</b>
        </div>
        <div className="row">
          <span>Spesa non coperta dai punti</span>
          <b>{euro(mine.spent - mine.used)}</b>
        </div>
        <div className="row line">
          <b>Il tuo saldo netto</b>
          <strong>{euro(net(mine))}</strong>
        </div>
      </div>
      <p>
        100 punti valgono 1 €. Il saldo è la differenza tra vincite e costo di
        tutte le cartelle. I punti riutilizzati sono già inclusi.
      </p>
      {people.length > 0 && (
        <>
          <h3>Conti del tavolo</h3>
          <div className="balances">
            <small>Nome</small>
            <small>Spese</small>
            <small>Vincite</small>
            <small>Saldo</small>
            {people.map((p) => (
              <div key={p.id}>
                <b>{p.name}</b>
                <span>{euro(p.spent)}</span>
                <span>{euro(p.won)}</span>
                <b className={net(p) < 0 ? "debit" : "ok"}>{euro(net(p))}</b>
              </div>
            ))}
          </div>
          {settled ? (
            <>
              <h3>{r.closed ? "Chi paga chi" : "Se chiudete ora"}</h3>
              {!transfers.length ? (
                <p>I conti sono in pari.</p>
              ) : (
                <div className="breakdown">
                  {transfers.map((t) => (
                    <div key={t.from.id + t.to.id} className="row transfer">
                      <b>{t.from.name}</b>
                      <ArrowRight size={16} />
                      <b className="grow">{t.to.name}</b>
                      <strong>{euro(t.amount)}</strong>
                    </div>
                  ))}
                </div>
              )}
              <small>
                Il calcolo presuppone che non vi siate già scambiati denaro.
                Regolate i saldi di persona a fine sessione.
              </small>
              <button
                className="outline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(summary);

                    toast("Riepilogo copiato");
                  } catch {
                    prompt("Copia il riepilogo", summary);
                  }
                }}
              >
                <Copy />
                Copia riepilogo
              </button>
            </>
          ) : (
            <p>
              I saldi sono provvisori. Dopo la tombola vedrete chi deve pagare
              chi.
            </p>
          )}
        </>
      )}
    </>
  );
}
