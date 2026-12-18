const prefix = "gauntlex.playground.terminal.v2:";
const maxBytes = 65_536;
const validID = /^[a-zA-Z0-9_-]{1,80}$/;
export type TerminalRecord = {
  sessionId: string; cursor: number; transcript: Uint8Array; running: boolean; interrupted: boolean;
};
export function rollTerminalTranscript(history: Uint8Array, bytes: Uint8Array) {
  const tail = bytes.subarray(Math.max(0, bytes.length - maxBytes));
  const old = history.subarray(Math.max(0, history.length - (maxBytes - tail.length)));
  const merged = new Uint8Array(old.length + tail.length);
  merged.set(old); merged.set(tail, old.length);
  if (history.length + bytes.length <= maxBytes) return merged;
  const firstLine = merged.subarray(0, 2048).indexOf(10);
  return firstLine < 0 ? merged : merged.slice(firstLine + 1);
}
export function loadTerminalRecord(key?: string): TerminalRecord | undefined {
  if (!key) return;
  try {
    const value = JSON.parse(sessionStorage.getItem(prefix + key) || "null");
    if (!value || typeof value.transcript !== "string" || value.transcript.length > 90_000) return;
    const sessionId = typeof value.sessionId === "string" && validID.test(value.sessionId) ? value.sessionId : "";
    const cursor = Number.isSafeInteger(value.cursor) && value.cursor >= 0 && value.cursor <= 2_050_000 ? value.cursor : 0;
    return { sessionId, cursor, transcript: Uint8Array.from(atob(value.transcript), character => character.charCodeAt(0)), running: value.running === true, interrupted: value.interrupted === true };
  } catch { return; }
}
export function saveTerminalRecord(key: string | undefined, record: TerminalRecord) {
  if (!key) return;
  try {
    let raw = "";
    for (let i = 0; i < record.transcript.length; i += 8192) raw += String.fromCharCode(...record.transcript.subarray(i, i + 8192));
    sessionStorage.setItem(prefix + key, JSON.stringify({...record, transcript: btoa(raw)}));
  } catch { /* Keep running even when this browser blocks storage. */ }
}
export function forgetTerminalRecord(key?: string) {
  if (!key) return;
  try { sessionStorage.removeItem(prefix + key); } catch { /* Best effort. */ }
}
export type TerminalTabs = { tabs: number[]; active: number };
export function loadTerminalTabs(key: string): TerminalTabs {
  try {
    const value = JSON.parse(sessionStorage.getItem(prefix + "tabs:" + key) || "null");
    if (value && Array.isArray(value.tabs)) {
      const tabs = [...new Set<number>(value.tabs.filter((v: unknown) => Number.isSafeInteger(v) && Number(v) > 0 && Number(v) < 100000))].slice(0, 2);
      if (tabs.length) return {tabs, active: tabs.includes(value.active) ? value.active : tabs[0]};
    }
  } catch { /* Use the first tab when storage is unavailable. */ }
  return { tabs: [1], active: 1 };
}
export function saveTerminalTabs(key: string, state: TerminalTabs) {
  try { sessionStorage.setItem(prefix + "tabs:" + key, JSON.stringify(state)); } catch { /* Best effort. */ }
}
