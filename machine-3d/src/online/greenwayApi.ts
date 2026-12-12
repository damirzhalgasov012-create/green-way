/**
 * Connection of the 3D machine to the shared Green Way database (Supabase project "green-way").
 *
 * The machine signs in with an ADMINISTRATOR account of the student app (email + password typed
 * on screen; the password is never stored, only the session token in sessionStorage of this tab).
 * It creates transactions only through the server function create_machine_tx: the server rounds
 * the weight, computes the EcoPoints, sets the 10-minute expiry and makes the one-time code.
 * The anon key below is public by design; tables are protected by Row Level Security.
 */
export const SUPABASE_URL = 'https://eoyauozzqfcuwfkpmlnd.supabase.co';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVveWF1b3p6cWZjdXdma3BtbG5kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcwODYwMDEsImV4cCI6MjExMjY2MjAwMX0.miCpy077W5lYt1Zcp4DM7PNGeAh5ji7YX-8Sred_AAk';
export const MACHINE_ID = 'GW-MACHINE-001';

/** Student app address (GitHub Pages). The QR code opens it with #tx-CODE. */
export function studentAppUrl(): string {
  try {
    // when the machine itself is served from the same site (…/green-way/machine.html) use that site
    if (location.protocol === 'https:' && location.hostname.endsWith('github.io')) return new URL('./', location.href).href;
  } catch {
    /* ignore */
  }
  return 'https://damirzhalgasov012-create.github.io/green-way/';
}
export const qrLink = (code: string) => `${studentAppUrl()}#tx-${code}`;

interface Session {
  access_token: string;
  refresh_token: string;
  expires_at: number; // ms
  email: string;
}
const KEY = 'gw_machine_session';
let session: Session | null = null;
try {
  const raw = sessionStorage.getItem(KEY);
  if (raw) session = JSON.parse(raw);
} catch {
  /* storage blocked: session lives in memory only */
}
function save(s: Session | null) {
  session = s;
  try {
    if (s) sessionStorage.setItem(KEY, JSON.stringify(s));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
export const currentSession = () => session;

export class ApiError extends Error {
  constructor(public code: 'network' | 'badCreds' | 'notAdmin' | 'server' | 'auth', msg?: string) {
    super(msg || code);
  }
}

async function call(path: string, init: RequestInit & { token?: string }, timeoutMs = 10000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(SUPABASE_URL + path, {
      ...init,
      signal: ctrl.signal,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${init.token || SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
  } catch {
    throw new ApiError('network');
  } finally {
    clearTimeout(timer);
  }
}

function fromAuth(j: { access_token: string; refresh_token: string; expires_in: number; user?: { email?: string } }, email?: string): Session {
  return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in - 60) * 1000, email: j.user?.email || email || '' };
}

async function token(): Promise<string> {
  if (!session) throw new ApiError('auth');
  if (Date.now() < session.expires_at) return session.access_token;
  const r = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: session.refresh_token }) });
  if (!r.ok) {
    save(null);
    throw new ApiError('auth');
  }
  save(fromAuth(await r.json(), session.email));
  return session!.access_token;
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await call(`/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(args), token: await token() });
  if (r.status === 401) {
    save(null);
    throw new ApiError('auth');
  }
  if (!r.ok) throw new ApiError('server', await r.text());
  return (await r.json()) as T;
}

/** Signs the machine in; only an administrator account is accepted. */
export async function signIn(email: string, password: string): Promise<string> {
  const r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) });
  if (r.status === 400 || r.status === 401) throw new ApiError('badCreds');
  if (!r.ok) throw new ApiError('server', await r.text());
  save(fromAuth(await r.json(), email));
  const admin = await rpc<boolean>('is_admin', {});
  if (!admin) {
    save(null);
    throw new ApiError('notAdmin');
  }
  return session!.email;
}

export function signOut() {
  save(null);
}

export interface MachineTx {
  code: string;
  cat: 'plastic' | 'paper' | 'metal';
  grams: number;
  points: number;
  created_at: string;
  expires_at: string;
  machine_id: string;
  item: string;
}

export function createMachineTx(input: { category: 'Plastic' | 'Paper' | 'Metal'; weightGrams: number; itemName: string }): Promise<MachineTx> {
  return rpc<MachineTx>('create_machine_tx', {
    p_cat: input.category.toLowerCase(),
    p_grams: Math.round(input.weightGrams * 10) / 10,
    p_item: input.itemName,
    p_machine: MACHINE_ID,
  });
}

/** Has a student confirmed this transaction? (administrators may read all transactions) */
export async function txClaimed(code: string): Promise<boolean> {
  const r = await call(`/rest/v1/transactions?code=eq.${encodeURIComponent(code)}&select=claimed_at`, { method: 'GET', token: await token() });
  if (r.status === 401) {
    save(null);
    throw new ApiError('auth');
  }
  if (!r.ok) throw new ApiError('server');
  const rows = (await r.json()) as { claimed_at: string | null }[];
  return !!rows[0]?.claimed_at;
}
