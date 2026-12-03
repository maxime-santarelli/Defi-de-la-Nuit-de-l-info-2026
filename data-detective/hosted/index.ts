import './engine.js';
import './workflow.js';
import demo from './demo.json' with { type: 'json' };

type State = { id: string; revision: number };
type Event = { time: string; seq: number; [key: string]: unknown };
type SignedEvent = { event: Event; mac: string };
type Payload = { state: State | null; events: SignedEvent[] };
type Session = { version: number; payload: Payload };
type Scope = typeof globalThis & {
  MemoriaDetectiveWorkflow: {
    run(
      state: State | null,
      path: string,
      body: Record<string, unknown>,
      demo: unknown,
      makeId: () => string,
    ): { state: State; events: Record<string, unknown>[]; result: unknown };
  };
};

const { run } = (globalThis as Scope).MemoriaDetectiveWorkflow;
const permittedOrigins = new Set(['https://maxime-santarelli.github.io', 'https://mastr00.github.io']);
const actions = new Set(['state', 'audit', 'load', 'demo', 'simulate', 'decision']);
const table = new URL('/rest/v1/memoria_detective_sessions', Deno.env.get('SUPABASE_URL')!);
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const encoder = new TextEncoder();
const signingKey = crypto.subtle.importKey(
  'raw',
  encoder.encode(Deno.env.get('MEMORIA_SIGNING_KEY') ?? serviceKey),
  { name: 'HMAC', hash: 'SHA-256' },
  false,
  ['sign', 'verify'],
);

class RequestError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    const fields = value as Record<string, unknown>;
    return (
      '{' +
      Object.keys(fields)
        .sort()
        .map((key) => JSON.stringify(key) + ':' + canonical(fields[key]))
        .join(',') +
      '}'
    );
  }
  return JSON.stringify(value);
}

async function sign(value: string) {
  const mac = await crypto.subtle.sign('HMAC', await signingKey, encoder.encode(value));
  return Array.from(new Uint8Array(mac), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function verifies(mac: string, value: string) {
  if (!/^[a-f0-9]{64}$/.test(mac)) return false;
  const bytes = Uint8Array.from(mac.match(/../g)!, (pair) => Number.parseInt(pair, 16));
  return crypto.subtle.verify('HMAC', await signingKey, bytes, encoder.encode(value));
}

async function identify(token: string | null) {
  if (token) {
    const [id, mac] = token.split('.');
    if (/^[a-f0-9-]{36}$/.test(id) && mac && (await verifies(mac, `memoria:session:${id}`)))
      return { id, token };
    throw new RequestError(
      'Session expirée. Rouvrez la vérification pour démarrer une nouvelle session.',
      401,
    );
  }
  const id = crypto.randomUUID();
  return { id, token: `${id}.${await sign(`memoria:session:${id}`)}` };
}

async function database(method: string, url: URL, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 409)
    throw new RequestError('Le résultat a évolué dans un autre onglet. Rouvrez la vérification.', 409);
  if (!response.ok) throw new Error(`Stockage indisponible (${response.status})`);
  return response.json();
}

async function read(id: string): Promise<Session | undefined> {
  const url = new URL(table);
  url.searchParams.set('id', `eq.${id}`);
  url.searchParams.set('select', 'version,payload');
  const [session] = await database('GET', url);
  return session;
}

async function save(id: string, current: Session | undefined, payload: Payload) {
  if (!current) {
    await database('POST', table, { id, payload });
    return;
  }
  const url = new URL(table);
  url.searchParams.set('id', `eq.${id}`);
  url.searchParams.set('version', `eq.${current.version}`);
  const [updated] = await database('PATCH', url, { version: current.version + 1, payload });
  if (!updated)
    throw new RequestError('Le résultat a évolué dans un autre onglet. Rouvrez la vérification.', 409);
}

const entryMessage = (id: string, prev: string, event: Event) =>
  `memoria:audit:${id}:${prev}:${canonical(event)}`;

async function signedJournal(
  id: string,
  previous: SignedEvent[],
  newEvents: Record<string, unknown>[],
) {
  if (previous.length + newEvents.length > 500)
    throw new RequestError('Ce journal a atteint sa limite de 500 entrées.');
  const entries = [...previous];
  for (const data of newEvents) {
    const event = { ...data, seq: entries.length + 1, time: new Date().toISOString() };
    const mac = await sign(entryMessage(id, entries.at(-1)?.mac ?? '', event));
    entries.push({ event, mac });
  }
  return entries;
}

async function audit(id: string, entries: SignedEvent[]) {
  let prev = '';
  let integrity = true;
  for (const [index, { event, mac }] of entries.entries()) {
    if (event.seq !== index + 1 || !(await verifies(mac, entryMessage(id, prev, event)))) {
      integrity = false;
      break;
    }
    prev = mac;
  }
  return { events: entries.map(({ event }) => event).reverse(), storage: 'server', integrity };
}

async function handle(request: Request) {
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))
    throw new RequestError('Un objet JSON est attendu.', 415);
  if (Number(request.headers.get('Content-Length')) > 100000)
    throw new RequestError('Requête trop volumineuse.', 413);
  const raw = await request.text();
  if (encoder.encode(raw).length > 100000) throw new RequestError('Requête trop volumineuse.', 413);
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    throw new RequestError('Requête JSON invalide.');
  }
  if (!input || typeof input !== 'object' || Array.isArray(input) || !actions.has(input.action))
    throw new RequestError('Action inconnue.');
  const { id, token } = await identify(request.headers.get('X-Memoria-Session'));
  const current = await read(id);
  const previous = current?.payload ?? { state: null, events: [] };
  if (input.action === 'audit') return { session: token, result: await audit(id, previous.events) };
  const body = input.body ?? {};
  if (typeof body !== 'object' || Array.isArray(body)) throw new RequestError('Paramètres invalides.');
  let next;
  try {
    next = run(previous.state, input.action, body, demo, () => crypto.randomUUID());
  } catch (error) {
    throw new RequestError(error instanceof Error ? error.message : 'Action impossible.');
  }
  if (input.action !== 'state' || !previous.state || next.events.length) {
    const events = await signedJournal(id, previous.events, next.events);
    await save(id, current, { state: next.state, events });
  }
  return { session: token, result: next.result };
}

Deno.serve(async (request) => {
  const origin = request.headers.get('Origin');
  const headers = new Headers({ Vary: 'Origin', 'Cache-Control': 'no-store' });
  if (!origin || !permittedOrigins.has(origin))
    return Response.json({ error: 'Origine non autorisée.' }, { status: 403, headers });
  headers.set('Access-Control-Allow-Origin', origin);
  if (request.method === 'OPTIONS') {
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type, X-Memoria-Session');
    return new Response(null, { status: 204, headers });
  }
  if (request.method !== 'POST')
    return Response.json({ error: 'Méthode non autorisée.' }, { status: 405, headers });
  try {
    return Response.json(await handle(request), { headers });
  } catch (error) {
    if (error instanceof RequestError)
      return Response.json({ error: error.message }, { status: error.status, headers });
    console.error(error instanceof Error ? error.message : 'Erreur');
    return Response.json(
      { error: 'Le serveur Data Detective est momentanément indisponible.' },
      { status: 503, headers },
    );
  }
});
