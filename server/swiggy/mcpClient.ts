// Swiggy Food MCP client: Streamable HTTP via the official MCP TypeScript SDK.
// Tools are discovered at runtime with tools/list; a call to a tool the server does not advertise, or with
// arguments that do not satisfy its inputSchema, fails loudly instead of guessing.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { config } from '../config.js';
import type { SessionRow } from '../security/session.js';
import { readTokens, refreshTokens, SwiggyAuthError } from './oauth.js';
import type { McpTraceEntry } from '../../shared/types.js';

export interface ToolInfo {
  name: string;
  description?: string;
  inputSchema: { type?: string; properties?: Record<string, unknown>; required?: string[]; anyOf?: { required?: string[] }[] };
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean };
}

export class ToolUnavailableError extends Error {
  constructor(public readonly tool: string) { super(`Swiggy MCP does not currently offer "${tool}" to this account.`); }
}
export class McpDomainError extends Error {
  constructor(message: string, public readonly tool: string, public readonly reportId?: string) { super(message); }
}

interface Conn { client: Client; token: string; tools?: { list: ToolInfo[]; at: number } }
const conns = new Map<string, Conn>();
const TOOLS_TTL_MS = 10 * 60 * 1000;

export type Trace = McpTraceEntry[];

async function connect(session: SessionRow, forceRefresh = false): Promise<Conn> {
  let tokens = readTokens(session);
  if (!tokens) throw new SwiggyAuthError('Sign in with Swiggy to see live prices.');
  if (forceRefresh || (tokens.expires_at && tokens.expires_at - Date.now() < 60_000)) tokens = await refreshTokens(session);
  const existing = conns.get(session.id);
  if (existing && existing.token === tokens.access_token) return existing;
  if (existing) await existing.client.close().catch(() => undefined);
  const transport = new StreamableHTTPClientTransport(new URL(config.swiggyFoodPath, config.swiggyMcpBase), {
    requestInit: { headers: { Authorization: `Bearer ${tokens.access_token}` } },
  });
  const client = new Client({ name: 'mealcompare', version: '1.0.0' });
  try {
    await client.connect(transport);
  } catch (e) {
    if (isAuthError(e) && !forceRefresh) return connect(session, true);
    if (isAuthError(e)) throw new SwiggyAuthError('Your Swiggy session expired. Please sign in again.');
    throw e;
  }
  const conn: Conn = { client, token: tokens.access_token };
  conns.set(session.id, conn);
  return conn;
}

function isAuthError(e: unknown) {
  const msg = String((e as Error)?.message || e);
  const code = (e as { code?: number })?.code;
  return code === 401 || code === -32001 || /\b401\b|invalid_token|unauthori[sz]ed|Authentication required/i.test(msg);
}

export function dropConnection(sessionId: string) {
  const c = conns.get(sessionId);
  conns.delete(sessionId);
  void c?.client.close().catch(() => undefined);
}

export async function listTools(session: SessionRow, fresh = false): Promise<ToolInfo[]> {
  const conn = await connect(session);
  if (!fresh && conn.tools && Date.now() - conn.tools.at < TOOLS_TTL_MS) return conn.tools.list;
  const out: ToolInfo[] = [];
  let cursor: string | undefined;
  do {
    const page = await conn.client.listTools(cursor ? { cursor } : undefined);
    out.push(...(page.tools as unknown as ToolInfo[]));
    cursor = page.nextCursor;
  } while (cursor);
  conn.tools = { list: out, at: Date.now() };
  return out;
}

export async function hasTool(session: SessionRow, name: string) {
  return (await listTools(session)).some((t) => t.name === name);
}

/** Validates args against the advertised inputSchema: required keys must be present; unknown keys are rejected. */
export function validateArgs(tool: ToolInfo, args: Record<string, unknown>) {
  const props = tool.inputSchema?.properties;
  const missing = (tool.inputSchema?.required || []).filter((k) => args[k] === undefined || args[k] === null || args[k] === '');
  if (missing.length) throw new Error(`${tool.name}: missing required argument(s) ${missing.join(', ')}`);
  const anyOf = tool.inputSchema?.anyOf?.filter((a) => a.required?.length);
  if (anyOf?.length && !anyOf.some((a) => a.required!.every((k) => args[k] !== undefined))) {
    throw new Error(`${tool.name}: needs one of ${anyOf.map((a) => a.required!.join('+')).join(' or ')}`);
  }
  if (props) {
    const unknown = Object.keys(args).filter((k) => !(k in props));
    if (unknown.length) throw new Error(`${tool.name}: argument(s) not in Swiggy's schema: ${unknown.join(', ')}`);
  }
}

/** Reads Swiggy's documented result shape: structuredContent, else a JSON envelope in content[0].text. */
export function readResult(tool: string, res: { structuredContent?: unknown; content?: unknown; isError?: boolean }) {
  let env: any = res.structuredContent;
  if (!env || (typeof env === 'object' && !Object.keys(env as object).length)) {
    const first = Array.isArray(res.content) ? (res.content[0] as { text?: string }) : undefined;
    try { env = first?.text ? JSON.parse(first.text) : undefined; } catch { env = { success: !res.isError, message: first?.text }; }
  }
  if (res.isError || env?.success === false) {
    const msg = env?.error?.message || env?.message || `${tool} failed`;
    throw new McpDomainError(String(msg), tool, env?.error?.reportId);
  }
  if (env && typeof env === 'object' && 'data' in env) return env.data;
  return env;
}

export interface CallOpts { trace?: Trace; label?: string; stage?: 1 | 2 | 3 }

export async function callTool<T = any>(session: SessionRow, name: string, args: Record<string, unknown>, opts: CallOpts = {}): Promise<T> {
  const t0 = Date.now();
  const record = (ok: boolean, detail: string) =>
    opts.trace?.push({ tool: name, label: opts.label || name, stage: opts.stage || 1, ms: Date.now() - t0, ok, detail });
  const clean = Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined));
  try {
    const tools = await listTools(session);
    const info = tools.find((t) => t.name === name);
    if (!info) throw new ToolUnavailableError(name);
    validateArgs(info, clean);
    let conn = await connect(session);
    let res;
    try {
      res = await conn.client.callTool({ name, arguments: clean });
    } catch (e) {
      if (!isAuthError(e)) throw e;
      dropConnection(session.id);
      conn = await connect(session, true);
      res = await conn.client.callTool({ name, arguments: clean });
    }
    const data = readResult(name, res as never) as T;
    record(true, 'Live Swiggy MCP response');
    return data;
  } catch (e) {
    record(false, String((e as Error).message).slice(0, 160));
    throw e;
  }
}
