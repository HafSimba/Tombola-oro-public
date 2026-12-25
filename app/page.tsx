"use client";
import { useEffect, useRef, useState, ReactNode } from "react";
import {
  Crown,
  Plus,
  Minus,
  Users,
  Volume2,
  VolumeX,
  BookOpen,
  ArrowLeft,
  ArrowRight,
  Copy,
  Share2,
  Check,
  X,
  Trophy,
  LogOut,
  Wallet,
  RotateCw,
  Pause,
  Play,
  Grid3X3,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  Settings,
  KeyRound,
  WifiOff,
  Hand,
  Eye,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { motion } from "framer-motion";
import { Terms, Accounts, prizeLabel } from "./finance";
import { credit, points, euro } from "../lib/accounts";
import { View, prizes, pot, codePattern } from "../lib/shared";
import type { Action } from "../lib/engine";
import { smorfia } from "../lib/smorfia";
function Step({
  n,
  set,
  max = 6,
}: {
  n: number;
  set: (n: number) => void;
  max?: number;
}) {
  return (
    <div className="step">
      <button
        aria-label="Diminuisci"
        disabled={n <= 1}
        onClick={() => set(n - 1)}
      >
        <Minus />
      </button>
      <b>{n}</b>
      <button
        aria-label="Aumenta"
        disabled={n >= max}
        onClick={() => set(n + 1)}
      >
        <Plus />
      </button>
    </div>
  );
}
function Brand() {
  return (
    <div className="brand">
      <div className="orn">
        <Crown fill="currentColor" />
      </div>
      <h1>
        Tombola <em>d’Oro</em>
      </h1>
    </div>
  );
}
function Prizes({ r }: { r?: View }) {
  return (
    <div className="prizes">
      {prizes.map((name, i) => {
        const won = r?.awards[i];
        return (
          <div key={name} className={r?.awards.length === i ? "current" : ""}>
            <Trophy />
            <div>
              <b>{name}</b>
              <small>
                {won
                  ? won.name + (won.auto ? " · automatico" : "")
                  : i === 4
                    ? "Tutti i 15 numeri"
                    : i + 2 + " sulla stessa riga"}
              </small>
              {won && <small>{won.numbers.join(" · ")}</small>}
            </div>
            <strong>
              {r && (r.legacy || r.configured) ? prizeLabel(r, i) : null}
            </strong>
          </div>
        );
      })}
    </div>
  );
}
let audio: AudioContext | undefined;
function cue(type: string) {
  try {
    if (localStorage.silent === "1") return;
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const count = type === "spin" ? 14 : type === "win" ? 5 : 1;
    for (let i = 0; i < count; i++) {
      const o = audio.createOscillator(),
        g = audio.createGain(),
        t =
          audio.currentTime +
          (type === "spin" ? i * 0.047 + i * i * 0.008 : i * 0.04);
      o.frequency.value =
        type === "spin"
          ? 500 - i * 14
          : type === "win"
            ? 1250 + Math.random() * 800
            : 800;
      o.type = "sine";
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(
        0.0001,
        t + (type === "spin" ? 0.045 : 0.26),
      );
      o.connect(g);
      g.connect(audio.destination);
      o.start(t);
      o.stop(t + 0.3);
    }
  } catch {}
}
function Icon({
  label,
  click,
  children,
}: {
  label: string;
  click: () => void;
  children: ReactNode;
}) {
  return (
    <button className="icon" title={label} aria-label={label} onClick={click}>
      {children}
    </button>
  );
}
const seconds = (ms: number) => Math.max(0, Math.ceil(ms / 1000));
function token(code: string) {
  const k = "id-" + code;
  return localStorage[k] || (localStorage[k] = crypto.randomUUID());
}
export default function Game() {
  const [r, setRoom] = useState<View | null>(null),
    [screen, setScreen] = useState("home"),
    [modal, show] = useState(""),
    [msg, notify] = useState(""),
    [busy, wait] = useState(false),
    [offline, down] = useState(false);
  const [sound, soundSet] = useState(true),
    [showNames, names] = useState(true),
    [code, change] = useState(""),
    [name, rename] = useState(""),
    [qty, quantity] = useState(1),
    [index, select] = useState(0),
    [now, time] = useState(0),
    [resume, back] = useState("");
  const ref = useRef<View | null>(null),
    offset = useRef(0),
    sending = useRef(false),
    timer = useRef(0),
    swipe = useRef(0),
    epoch = useRef(0);
  const self = r?.players.find((p) => p.id === r.me && !p.left),
    bank = !!self && r?.cashier === self.id,
    cashier = r?.players.find((p) => p.id === r.cashier);
  const spinning = !!r && r.reveal > now,
    open = !!r && !!r.open && now >= r.open && now < r.deadline;
  const won = !!r && !r.closed && r.won > 0 && now - r.won < 2550,
    award = r?.awards.at(-1),
    pi = r?.awards.length || 0,
    last = r?.draws.at(-1);
  function toast(s: string) {
    notify(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => notify(""), 3200);
  }
  function home() {
    epoch.current++;
    ref.current = null;
    setRoom(null);
    show("");
    setScreen("home");
    change("");
    down(false);
    history.replaceState(null, "", "/");
    back(localStorage.lastRoom || "");
  }
  function accept(v: View) {
    const old = ref.current;
    if (old && old.code === v.code && old.seq >= v.seq) return;
    if (
      old?.phase !== v.phase ||
      old.round !== v.round ||
      old.closed !== v.closed
    ) {
      select(0);
      show("");
      window.scrollTo(0, 0);
    }
    if (
      old?.draws.length !== v.draws.length &&
      v.reveal > Date.now() + offset.current
    )
      cue("spin");
    if (v.open && v.open !== old?.open) {
      show("");
    }
    if (
      !v.closed &&
      old?.won !== v.won &&
      v.won > Date.now() + offset.current - 2500 &&
      v.won
    ) {
      cue("win");
      show("");
    }

    ref.current = v;
    setRoom(v);
    change(v.code);
    localStorage.lastRoom = v.code;
    if (location.search !== "?t=" + v.code)
      history.replaceState(null, "", "/?t=" + v.code);
  }
  async function send(op: string, data: Partial<Action> = {}, target?: string) {
    const cur = ref.current,
      passive = op === "sync" || op === "beat",
      gen = epoch.current;
    if (sending.current && !passive) return;
    if (!passive) {
      sending.current = true;
      wait(true);
      if (op !== "claim") cue("tap");
    }
    const c = target || cur?.code || code;
    const start = Date.now();
    try {
      const key = op === "create" ? crypto.randomUUID() : token(c);
      const res = await fetch("/api/play", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op,
          code: c,
          token: key,
          round: cur?.round,
          configVersion: cur?.configVersion,
          turn: cur?.draws.length,
          seq: cur?.seq,
          ...data,
        }),
        signal: AbortSignal.timeout(10500),
      });
      const j = await res.json();
      if (gen !== epoch.current) return;
      if (res.status >= 500) throw Error();
      down(false);
      const delay = Date.now() - start;
      if (!cur || delay < 450)
        offset.current = j.now - Date.now() + Math.min(delay / 2, 125);
      time(Date.now() + offset.current);
      if (j.error) {
        if (op === "beat" && res.status === 400) {
          await send("sync");
          return;
        }
        if (res.status === 404) {
          delete localStorage.lastRoom;
          home();
        }
        if (!passive || res.status === 404) toast(j.error);
        if (op === "join" && j.error.includes("spettatore"))
          setScreen("spectate");
        return;
      }
      if (op === "leave") {
        delete localStorage.lastRoom;
        delete localStorage["id-" + c];
        home();
        return;
      }
      if (op === "create") localStorage["id-" + j.state.code] = key;
      if (j.state) {
        if (op === "lookup" && !j.state.me && !j.state.closed) {
          setScreen(j.state.phase === "lobby" ? "join" : "spectate");
          return;
        }
        if (op === "join" || op === "create") {
          localStorage.nickname = name.trim();
          show("");
        }
        accept(j.state);
      }
    } catch {
      if (gen === epoch.current) {
        if (cur) down(true);
        if (!passive || !cur)
          toast("Connessione non riuscita. Riprova tra poco.");
      }
    } finally {
      if (!passive) {
        sending.current = false;
        wait(false);
      }
    }
  }
  useEffect(() => {
    soundSet(localStorage.silent !== "1");
    names(localStorage.noNames !== "1");
    rename(localStorage.nickname || "");
    back(localStorage.lastRoom || "");
    const c = new URLSearchParams(location.search).get("t")?.toUpperCase();
    if (c && codePattern.test(c)) {
      change(c);
      setScreen("join");
      void send("lookup", {}, c);
    }
  }, []);
  useEffect(() => {
    if (!r || r.closed) return;
    let stop = false,
      running = false,
      handle = 0;
    async function sync() {
      if (stop || running) return;
      running = true;
      const s = ref.current;
      if (s && !document.hidden) {
        const heartbeat =
          s.me === s.cashier &&
          s.me &&
          s.phase !== "finished" &&
          Date.now() + offset.current - s.beat > 15000 &&
          !s.deadline;
        await send(heartbeat ? "beat" : "sync");
      }
      running = false;
      if (!stop) {
        clearTimeout(handle);
        handle = window.setTimeout(
          sync,
          ref.current?.phase === "play" ? 710 : 1200,
        );
      }
    }
    handle = window.setTimeout(sync, 800);
    const clock = setInterval(() => time(Date.now() + offset.current), 100);
    document.addEventListener("visibilitychange", sync);
    return () => {
      stop = true;
      clearTimeout(handle);
      clearInterval(clock);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [r?.code, r?.closed]);
  useEffect(() => {
    if (open && r?.eligible) {
      show("");
      select(r.target);
      navigator.vibrate?.(120);
      cue("tap");
    }
  }, [open, r?.eligible]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") show("");
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const link = r ? location.origin + "/?t=" + r.code : "";

  const isHome = !r && screen === "home",
    isLobby = r?.phase === "lobby",
    isEnd = r?.phase === "finished";
  const codeInput = (
    <label>
      Codice tavolo
      <input
        autoComplete="off"
        autoCapitalize="characters"
        maxLength={6}
        placeholder="ABC234"
        value={code}
        onChange={(e) =>
          change(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
        }
      />
    </label>
  );
  const profile = (
    <>
      <label>
        Il tuo nome
        <input
          value={name}
          placeholder="Come ti chiami?"
          autoComplete="given-name"
          maxLength={18}
          onChange={(e) => rename(e.target.value)}
        />
      </label>
      <div className="row">
        <b>Le tue cartelle</b>
        <Step n={qty} set={quantity} />
      </div>
    </>
  );
  const list = r && (
    <div className="players">
      {r.players.map((p) => (
        <div key={p.id} className="row">
          <span className="avatar">{p.name[0].toUpperCase()}</span>
          <div className="grow">
            <b>
              {p.name}
              {p.id === r.me ? " (tu)" : ""}
            </b>
            <small>
              {p.left
                ? "Ha lasciato"
                : p.qty + (p.qty === 1 ? " cartella" : " cartelle")}
              {p.id === r.cashier ? " · Cassiere" : ""}
            </small>
          </div>
          {p.id === r.cashier && <Crown className="amber" />}
          {!r.cashier &&
          !isEnd &&
          !p.left &&
          self &&
          (!r.ballot.length || r.ballot.includes(p.id)) ? (
            <button
              className={"pill " + (self.vote === p.id ? "voted" : "")}
              onClick={() => send("vote", { id: p.id })}
              disabled={busy || r.players.length < 2}
            >
              {self.vote === p.id ? "Votato" : "Vota"} ·{" "}
              {r.players.filter((q) => q.vote === p.id).length}
            </button>
          ) : isLobby && p.ready ? (
            <Check className="ok" />
          ) : null}
          {isLobby &&
            !p.ready &&
            p.id !== r.me &&
            (bank || r.me === r.owner) && (
              <button
                aria-label={"Rimuovi " + p.name}
                onClick={() => {
                  if (confirm("Rimuovere " + p.name + " dal tavolo?"))
                    void send("remove", { id: p.id });
                }}
              >
                <X size={15} />
              </button>
            )}
        </div>
      ))}
    </div>
  );
  const election = r && (
    <section>
      <div className="row">
        <h3>
          {!cashier
            ? r.ballot.length
              ? "Ballottaggio"
              : "Eleggete il cassiere"
            : "Giocatori · " + r.players.length}
        </h3>
        {!!r.voteEnd && <strong>{seconds(r.voteEnd - now)}s</strong>}
      </div>
      {!cashier && (
        <p>
          {r.players.length < 2 && isLobby
            ? "Invita almeno un’altra persona per votare."
            : "Un voto a testa. Il cassiere stabilisce prezzo e premi e gira la ruota."}
        </p>
      )}
      {list}
    </section>
  );
  const replace = r &&
    cashier &&
    !bank &&
    self &&
    !isEnd &&
    now - r.beat >= 30000 && (
      <button className="outline" onClick={() => send("replace")}>
        Cambia cassiere offline
      </button>
    );
  const account = r?.accounts[r.me];
  const wallet = r && self && !r.legacy && (
    <button className="row walletLink" onClick={() => show("wallet")}>
      <Wallet />
      <b className="grow">Portafoglio</b>
      <strong>{points(account ? credit(account) : 0)}</strong>
      <ChevronRight />
    </button>
  );
  const closeSession = r &&
    self &&
    (bank || r.owner === r.me) &&
    Object.keys(r.accounts).length > 0 && (
      <button
        className="outline"
        disabled={busy}
        onClick={() => {
          if (
            confirm(
              "Chiudere la sessione per tutti? I conti resteranno consultabili ma non potrete fare altre rivincite.",
            )
          )
            void send("close");
        }}
      >
        Chiudi sessione e fai i conti
      </button>
    );
  const draws = r?.draws.slice(0, spinning ? -1 : undefined) || [],
    card = r?.cards[index];
  function move(d: number) {
    if (r?.cards.length) select((index + d + r.cards.length) % r.cards.length);
  }
  return (
    <main className={isHome ? "landing" : ""}>
      <div className="frame">
        {[0, 1, 2, 3].map((i) => (
          <i key={i} />
        ))}
      </div>
      <header>
        {isHome ? (
          <span className="toplabel">
            <span className="suit">♣</span> TOMBOLA ITALIANA
          </span>
        ) : r ? (
          <button className="toplabel" onClick={() => show("invite")}>
            <Users size={18} />
            {r.code}
          </button>
        ) : (
          <Icon label="Indietro" click={home}>
            <ArrowLeft />
          </Icon>
        )}
        <div className="tools">
          <Icon
            label={sound ? "Disattiva suoni" : "Attiva suoni"}
            click={() => {
              localStorage.silent = sound ? "1" : "0";
              soundSet(!sound);
              cue("tap");
            }}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </Icon>
          <Icon label="Regole" click={() => show("rules")}>
            <BookOpen />
          </Icon>
          {r && (
            <Icon label="Impostazioni" click={() => show("settings")}>
              <Settings />
            </Icon>
          )}
        </div>
      </header>
      {isHome ? (
        <div className="hero">
          <Brand />
          <div className="illustration" aria-hidden="true" />
          <div className="actions">
            <button
              className="gold"
              onClick={() => {
                cue("tap");
                setScreen("create");
              }}
            >
              <Plus />
              Crea un tavolo
            </button>
            <button
              className="outline"
              onClick={() => {
                cue("tap");
                setScreen("join");
              }}
            >
              <KeyRound />
              Entra con codice
            </button>
            {resume ? (
              <button
                className="text"
                onClick={() => {
                  change(resume);
                  send("lookup", {}, resume);
                }}
              >
                <RotateCw /> Rientra al tavolo {resume}
              </button>
            ) : (
              <button className="text" onClick={() => show("rules")}>
                <BookOpen /> Come si gioca
              </button>
            )}
          </div>
        </div>
      ) : !r ? (
        <div className="wrap setup">
          <Brand />
          <section>
            <h2>
              {screen === "create"
                ? "Nuovo tavolo"
                : screen === "spectate"
                  ? "Partita in corso"
                  : "Entra al tavolo"}
            </h2>
            {screen === "spectate" ? (
              <>
                <p>Puoi seguire le estrazioni e partecipare alla rivincita.</p>
                <button className="gold" onClick={() => send("sync")}>
                  <Eye />
                  Guarda la partita
                </button>
              </>
            ) : (
              <>
                {screen === "join" && codeInput}
                {profile}
                <button
                  className="gold"
                  disabled={
                    busy ||
                    !name.trim() ||
                    (screen === "join" && !codePattern.test(code))
                  }
                  onClick={() => send(screen, { name, qty })}
                >
                  {busy
                    ? "Un attimo…"
                    : screen === "create"
                      ? "Crea tavolo"
                      : "Entra"}{" "}
                  <ArrowRight />
                </button>
              </>
            )}
          </section>
        </div>
      ) : (
        <div className="wrap">
          {offline && (
            <div className="warning">
              <WifiOff /> Riconnessione in corso…
            </div>
          )}
          {r.closed ? (
            <section>
              <h2>Sessione conclusa</h2>
              {r.me ? (
                <Accounts r={r} toast={toast} />
              ) : (
                <p>I conti sono riservati ai giocatori.</p>
              )}
              <button className="text" onClick={home}>
                Torna alla home
              </button>
            </section>
          ) : isLobby ? (
            <>
              <div className="center">
                <h2>Sala d’attesa</h2>
                <p>
                  Partita {r.round} · {r.players.length} / 30 giocatori
                </p>
              </div>
              <button className="outline" onClick={() => show("invite")}>
                <UserPlus />
                Invita al tavolo · {r.code}
              </button>
              {!self && (
                <section>
                  {profile}
                  <button
                    className="gold"
                    onClick={() => send("join", { name, qty })}
                  >
                    Partecipa
                  </button>
                </section>
              )}
              {replace}
              {wallet}
              {!cashier && election}
              {self && (
                <section>
                  <div className="row">
                    <b>Le tue cartelle</b>
                    <Step n={self.qty} set={(qty) => send("qty", { qty })} />
                  </div>
                  {cashier && (
                    <Terms
                      key={r.configVersion}
                      r={r}
                      player={self}
                      busy={busy}
                      send={send}
                    />
                  )}
                </section>
              )}
              {cashier && election}
              {closeSession}
            </>
          ) : isEnd ? (
            <section className="center">
              <Trophy className="big" />
              <h2>Tombola!</h2>
              <h3>
                {award?.name} vince {prizeLabel(r, 4)}
              </h3>
              <Prizes r={r} />
              {wallet}
              {self && !r.legacy && (
                <button className="text" onClick={() => show("wallet")}>
                  Vedi chi paga chi
                </button>
              )}
              {self && (
                <button className="gold" onClick={() => send("again")}>
                  <RotateCw />
                  Rivincita
                </button>
              )}
              {closeSession}
              <button className="text" onClick={home}>
                Torna alla home
              </button>
            </section>
          ) : (
            <>
              {replace}
              {!cashier && election}
              <button className="jackpot" onClick={() => show("prizes")}>
                <Trophy />
                {prizes[pi]} <strong>{prizeLabel(r, pi)}</strong>
                <ChevronRight />
              </button>
              <div className="wheel">
                <div
                  className={spinning ? "disk spin" : "disk"}
                  style={{ transform: "rotate(" + -(last || 0) * 4 + "deg)" }}
                />
                <b aria-live="polite">{spinning ? "?" : last || "★"}</b>
              </div>
              {showNames && (
                <div className="smorfia">
                  {spinning
                    ? "La ruota gira…"
                    : last
                      ? smorfia[last - 1]
                      : "La prima estrazione"}
                </div>
              )}
              <button className="history" onClick={() => show("board")}>
                <small>{draws.length} / 90</small>
                {draws.slice(-6).map((n) => (
                  <i key={n}>{n}</i>
                ))}
                <Grid3X3 />
              </button>
              {card ? (
                <div
                  className="card"
                  onTouchStart={(e) => (swipe.current = e.touches[0].clientX)}
                  onTouchEnd={(e) => {
                    const d = swipe.current - e.changedTouches[0].clientX;
                    if (Math.abs(d) > 45) move(Math.sign(d));
                  }}
                >
                  <div className="row">
                    <button
                      aria-label="Cartella precedente"
                      disabled={r.cards.length === 1}
                      onClick={() => move(-1)}
                    >
                      <ChevronLeft />
                    </button>
                    <b>
                      Cartella {index + 1} / {r.cards.length}
                    </b>
                    <small>
                      {card.flat().filter((n) => draws.includes(n)).length} su
                      15
                    </small>
                    <button
                      aria-label="Cartella successiva"
                      disabled={r.cards.length === 1}
                      onClick={() => move(1)}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                  <div className="cells">
                    {card.flat().map((n, i) => (
                      <div
                        className={
                          !n ? "empty" : draws.includes(n) ? "marked" : ""
                        }
                        key={i}
                      >
                        <b>{n || ""}</b>
                      </div>
                    ))}
                  </div>
                  <div className="dots">
                    {r.cards.map((_, i) => (
                      <button
                        key={i}
                        aria-label={"Cartella " + (i + 1)}
                        className={index === i ? "on" : ""}
                        onClick={() => select(i)}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <p className="center">Stai guardando la partita</p>
              )}
              <div className="control">
                {r.deadline && !spinning ? (
                  r.eligible ? (
                    <button
                      className="gold claim"
                      disabled={!open || busy}
                      onClick={() => send("claim")}
                    >
                      <Hand />
                      {prizes[pi]}! · {seconds(r.deadline - now)}s
                    </button>
                  ) : (
                    <p>
                      {prizes[pi]} in gioco · {seconds(r.deadline - now)} s
                    </p>
                  )
                ) : bank ? (
                  <div className="row">
                    <button
                      className="red"
                      disabled={spinning || won || busy || r.paused}
                      onClick={() => send("draw")}
                    >
                      <RotateCw />
                      {r.paused
                        ? "In pausa"
                        : spinning
                          ? "Estrazione…"
                          : "Gira la ruota"}
                    </button>
                    <Icon
                      label={r.paused ? "Riprendi" : "Pausa"}
                      click={() => send("pause", { ready: !r.paused })}
                    >
                      {r.paused ? <Play /> : <Pause />}
                    </Icon>
                  </div>
                ) : (
                  <p>
                    {r.paused
                      ? "Partita in pausa"
                      : spinning
                        ? "Estrazione in corso…"
                        : cashier
                          ? "Estrae " + cashier.name
                          : "In attesa del cassiere"}
                  </p>
                )}
              </div>
              <nav>
                <button onClick={() => show("board")}>
                  <Grid3X3 />
                  Tabellone
                </button>
                <button onClick={() => show("prizes")}>
                  <Trophy />
                  Premi
                </button>
                <button onClick={() => show("players")}>
                  <Users />
                  Sala
                </button>
              </nav>
              {wallet}
            </>
          )}
          {won && award && (
            <div className="celebrate">
              {Array.from({ length: 34 }, (_, i) => (
                <i
                  style={{
                    left: ((i * 37) % 100) + "%",
                    animationDelay: (i % 7) * 0.075 + "s",
                  }}
                  key={i}
                />
              ))}
              <motion.section initial={{ scale: 0.8 }} animate={{ scale: 1 }}>
                <Trophy className="big" />
                <h2>{prizes[pi - 1]}!</h2>
                <h3>
                  {award.name} · {prizeLabel(r, pi - 1)}
                </h3>
                <p>{award.numbers.join(" · ")}</p>
                {award.auto && <small>Premio automatico</small>}
              </motion.section>
            </div>
          )}
        </div>
      )}
      {modal && !(open && r?.eligible) && (
        <div className="backdrop" onClick={() => show("")}>
          <motion.section
            initial={{ y: 28 }}
            animate={{ y: 0 }}
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row">
              <h2>
                {
                  {
                    rules: "Come si gioca",
                    invite: "Invita al tavolo",
                    settings: "Impostazioni",
                    prizes: "Montepremi",
                    wallet: "Portafoglio",
                    board: "Tabellone",
                    players: "Al tavolo",
                  }[modal]
                }
              </h2>
              <Icon label="Chiudi" click={() => show("")}>
                <X />
              </Icon>
            </div>
            {modal === "rules" && (
              <>
                <h3>1. Prepara il tavolo</h3>
                <p>
                  Entrate in 2–30 con un nome e da 1 a 6 cartelle. Votate il
                  cassiere. In caso di parità si va al ballottaggio, poi al
                  sorteggio. Prima di ogni partita il cassiere conferma il
                  prezzo per cartella e distribuisce tutti i punti tra i cinque
                  premi. Se cambiano le cartelle, il prezzo o i premi, tutti
                  devono confermare di nuovo.
                </p>
                <h3>2. Segui la ruota</h3>
                <p>
                  Quando tutti sono pronti, il cassiere avvia e gira la ruota.
                  Ogni numero da 1 a 90 esce una sola volta. Le cartelle si
                  segnano da sole. Scorri per cambiare cartella.
                </p>
                <h3>3. Chiama il premio</h3>
                <p>
                  Premi il pulsante entro 12 secondi! Vince il primo tocco
                  valido registrato dal server. La velocità della rete può
                  incidere. Se nessuno preme, il premio va all’unico avente
                  diritto o viene sorteggiato tra i giocatori idonei.
                </p>
                <Prizes r={r ?? undefined} />
                <p>
                  Si gioca in ordine, una volta per premio. Puoi vincere più
                  volte sulla stessa riga. La tombola chiude la partita.
                </p>
                <h3>4. Portafoglio e conti</h3>
                <p>
                  100 punti valgono 1 €. Alla rivincita puoi usare le vincite
                  per le nuove cartelle. Al termine della sessione il cassiere o
                  il creatore chiude i conti. Il gioco indica chi paga chi,
                  senza effettuare pagamenti. Copia il riepilogo prima che la
                  sala scada dopo 24 ore di inattività.
                </p>
              </>
            )}
            {modal === "invite" && r && (
              <div className="center">
                <h2 className="code">{r.code}</h2>
                <QRCodeSVG value={link} size={174} marginSize={3} />
                <p>Inquadra il QR o condividi il link.</p>
                <button
                  className="gold"
                  onClick={async () => {
                    try {
                      if (navigator.share) {
                        await navigator.share({
                          title: "Tombola d’Oro",
                          url: link,
                        });
                        return;
                      }
                      await navigator.clipboard.writeText(link);
                      toast("Link copiato!");
                    } catch {}
                  }}
                >
                  <Share2 />
                  Condividi invito
                </button>
                <button
                  className="text"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(link);
                      toast("Link copiato!");
                    } catch {
                      prompt("Copia il link", link);
                    }
                  }}
                >
                  <Copy />
                  Copia link
                </button>
              </div>
            )}
            {modal === "settings" && (
              <>
                <button
                  className="row line"
                  onClick={() => {
                    localStorage.noNames = showNames ? "1" : "0";
                    names(!showNames);
                  }}
                >
                  Smorfia napoletana{" "}
                  <strong>{showNames ? "Attiva" : "Disattivata"}</strong>
                </button>
                <button className="outline" onClick={home}>
                  Torna alla home
                </button>
                {self && !isEnd && !r?.closed && (
                  <button
                    className="text"
                    onClick={() => {
                      if (confirm("Lasciare definitivamente il tavolo?"))
                        void send("leave");
                    }}
                  >
                    <LogOut />
                    Lascia il tavolo
                  </button>
                )}
              </>
            )}
            {modal === "wallet" && r && self && (
              <Accounts r={r} toast={toast} />
            )}
            {modal === "prizes" && r && (
              <>
                <h3>
                  {r.legacy
                    ? pot(r) + " gettoni virtuali"
                    : points(pot(r)) + " · " + euro(pot(r))}
                </h3>
                <Prizes r={r} />
              </>
            )}
            {modal === "board" && (
              <>
                <p>{draws.length} numeri estratti</p>
                <div className="board">
                  {Array.from({ length: 90 }, (_, i) => (
                    <b className={draws.includes(i + 1) ? "on" : ""} key={i}>
                      {i + 1}
                    </b>
                  ))}
                </div>
              </>
            )}
            {modal === "players" && list}
          </motion.section>
        </div>
      )}
      {msg && (
        <div role="status" className="toast">
          {msg}
        </div>
      )}
    </main>
  );
}
