import { get, put, head, BlobPreconditionFailedError } from "@vercel/blob";
import {
  Action,
  apply,
  create,
  view,
  validate,
  check,
  Room,
  Invalid,
  tick,
} from "../../../lib/engine";
type RecordVersion = { room: Room; tag: string };
const cached = new Map<string, RecordVersion & { until: number }>();
const inflight = new Map<string, Promise<RecordVersion | null>>();
const local = !process.env.VERCEL && !process.env.BLOB_READ_WRITE_TOKEN;
const path = (code: string) => "rooms/" + code + ".json";
function save(v: RecordVersion) {
  const code = v.room.code;
  if ((cached.get(code)?.room.seq ?? -1) <= v.room.seq)
    cached.set(code, { ...v, until: Date.now() + 850 });
  if (cached.size > 500) cached.delete(cached.keys().next().value!);
}
async function load(code: string, read: boolean) {
  const last = cached.get(code);
  if (local || (read && last && last.until > Date.now())) return last || null;
  if (!inflight.has(code)) {
    inflight.set(
      code,
      (async () => {
        try {
          const b = await get(path(code), {
            access: "private",
            useCache: false,
            // Compressed responses may carry a weak ETag that cannot be used for If-Match.
            headers: { "accept-encoding": "identity" },
            ifNoneMatch: last?.tag,
          });
          if (!b) return null;
          const v =
            b.statusCode === 304
              ? last!
              : {
                  room: (await new Response(b.stream).json()) as Room,
                  tag: b.blob.etag,
                };
          if (v.tag.startsWith("W/")) {
            const metadata = await head(path(code));
            if (v.tag.slice(2) !== metadata.etag)
              throw new Error("Versione cambiata durante la lettura");
            v.tag = metadata.etag;
          }
          save(v);
          return v;
        } finally {
          inflight.delete(code);
        }
      })(),
    );
  }
  return inflight.get(code)!;
}
async function commit(room: Room, tag?: string) {
  room.seq++;
  room.expires = Date.now() + 86400000;
  if (local) {
    if (cached.get(room.code)?.tag !== tag) return false;
    save({ room, tag: String(room.seq) });
    return true;
  }
  try {
    const result = await put(path(room.code), JSON.stringify(room), {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: !!tag,
      ifMatch: tag,
      ttlDays: 2,
    });
    save({ room, tag: result.etag });
    return true;
  } catch (e) {
    if (e instanceof BlobPreconditionFailedError) return false;
    throw e;
  }
}
const response = (body: object, status = 200) =>
  Response.json(
    { ...body, now: Date.now() },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
const limits = new Map<string, number[]>();
function throttle(req: Request, a: Action) {
  const key =
    (req.headers.get("x-real-ip") || "local") +
    (a.op === "create" ? "-new" : "");
  const t = Date.now(),
    recent = (limits.get(key) || []).filter((n) => n > t - 60000);
  check(
    recent.length < (a.op === "create" ? 15 : 6000),
    "Troppe richieste. Riprova tra poco.",
  );
  limits.set(key, [...recent, t]);
  if (limits.size > 1000) limits.delete(limits.keys().next().value!);
}
export async function POST(req: Request) {
  try {
    check(
      req.headers.get("content-type")?.startsWith("application/json") &&
        Number(req.headers.get("content-length")) < 2048,
      "Richiesta non valida.",
    );
    const body = await req.text();
    check(body.length < 2048, "Richiesta troppo grande.");
    const a: Action = JSON.parse(body);
    validate(a);
    throttle(req, a);
    const time = Date.now(),
      read = a.op === "sync" || a.op === "lookup";
    if (a.op === "create") {
      const r = create(a, time);
      if (await commit(r)) return response({ state: view(r, a.token) });
    } else
      for (let i = 0; i < 12; i++) {
        const prev = await load(a.code, read && i === 0);
        if (!prev || prev.room.expires < time)
          return response({ error: "Tavolo inesistente o scaduto." }, 404);
        const r = structuredClone(prev.room),
          changed = tick(r, time);
        if (!read) apply(r, a, time);
        if ((read && !changed) || (await commit(r, prev.tag))) {
          return response(
            read && a.seq === r.seq ? {} : { state: view(r, a.token) },
          );
        }
        await new Promise((ok) =>
          setTimeout(ok, 10 + Math.random() * 65 * (i + 1)),
        );
      }
    return response({ error: "Tavolo occupato, riprova." }, 409);
  } catch (e) {
    if (e instanceof Invalid || e instanceof SyntaxError)
      return response({ error: e.message }, 400);
    console.error("Archivio", e instanceof Error ? e.message : "Errore");
    return response(
      { error: "Connessione al tavolo interrotta. Riprova." },
      503,
    );
  }
}
