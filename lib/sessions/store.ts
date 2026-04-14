import { nanoid } from "nanoid";
import type { Session } from "./types";

/**
 * Process-global in-memory session store. Survives HMR in dev by attaching
 * to `globalThis`. Intended for single-instance / local-dev use only.
 */
const g = globalThis as unknown as { __vibeeeSessions?: Map<string, Session> };
if (!g.__vibeeeSessions) g.__vibeeeSessions = new Map<string, Session>();
const sessions = g.__vibeeeSessions;

export function createSessionId(): string {
  return nanoid(12);
}

export function createEmptySession(id: string = createSessionId()): Session {
  const now = Date.now();
  const session: Session = {
    id,
    createdAt: now,
    lastActivityAt: now,
    status: "booting",
    sandbox: null,
    previewUrl: null,
    wireMessages: [],
    chat: [],
    tokensUsed: { input: 0, output: 0, cacheCreate: 0, cacheRead: 0 },
    running: false,
    logs: [],
    errorMessage: null,
  };
  sessions.set(id, session);
  return session;
}

export function getSession(id: string): Session | undefined {
  return sessions.get(id);
}

export function requireSession(id: string): Session {
  const s = sessions.get(id);
  if (!s) throw new Error(`Session ${id} not found`);
  return s;
}

export function deleteSession(id: string): boolean {
  return sessions.delete(id);
}

export function listSessions(): Session[] {
  return Array.from(sessions.values());
}

export function touchSession(session: Session): void {
  session.lastActivityAt = Date.now();
}
