import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/backendWarmup.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const renderBase = "https://gauntlex-np5w.onrender.com";
let instance = 0;
async function freshModule() {
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}#${++instance}`);
}

function browser(t, { hostname = "gauntlex.vercel.app", visible = true, prerendering = false, userAgent = "Mozilla/5.0", webdriver = false, framed = false, storage = new Map(), reject = false, blockedStorage = false } = {}) {
  const calls = [];
  const doc = new EventTarget();
  doc.visibilityState = visible ? "visible" : "hidden";
  doc.prerendering = prerendering;
  const win = {
    location: { hostname },
    localStorage: {
      getItem(key) { if (blockedStorage) throw Error("blocked"); return storage.get(key) ?? null; },
      setItem(key, value) { if (blockedStorage) throw Error("blocked"); storage.set(key, value); },
    },
  };
  win.top = framed ? {} : win;
  const replacements = {
    document: doc, window: win, navigator: { userAgent, webdriver },
    fetch: async (...args) => {
      calls.push(args);
      if (reject) throw Error("network failure");
      return new Response(null);
    },
  };
  const previous = Object.fromEntries(Object.keys(replacements).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(replacements)) Object.defineProperty(globalThis, key, { value, configurable: true });
  t.after(() => {
    for (const [key, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  return { doc, calls, storage };
}

test("visible production visit makes exactly one anonymous, nonblocking liveness request", async t => {
  const { calls } = browser(t);
  const { warmBackendOnVisit } = await freshModule();
  assert.equal(warmBackendOnVisit(true, renderBase), undefined);
  warmBackendOnVisit(true, renderBase);
  assert.deepEqual(calls, [["https://gauntlex-np5w.onrender.com/health", {
    method: "HEAD", mode: "no-cors", credentials: "omit", cache: "no-store",
    redirect: "error", referrerPolicy: "no-referrer",
  }]]);
});

test("deduplicates reloads and new tabs during the cooldown", async t => {
  const { calls, storage } = browser(t);
  (await freshModule()).warmBackendOnVisit(true, renderBase);
  (await freshModule()).warmBackendOnVisit(true, renderBase);
  assert.equal(calls.length, 1);
  storage.set("gauntlex:backend-warmup-at", String(Date.now() - 11 * 60_000));
  (await freshModule()).warmBackendOnVisit(true, renderBase);
  assert.equal(calls.length, 2);
});

test("hidden/prerendered page waits for actual visible activation, once", async t => {
  const { calls, doc } = browser(t, { visible: false, prerendering: true });
  (await freshModule()).warmBackendOnVisit(true, renderBase);
  assert.equal(calls.length, 0);
  doc.visibilityState = "visible";
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(calls.length, 0);
  doc.prerendering = false;
  doc.dispatchEvent(new Event("prerenderingchange"));
  assert.equal(calls.length, 1);
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(calls.length, 1);
});

for (const [name, options, production] of [
  ["development", {}, false],
  ["preview deployment", { hostname: "gauntlex-preview.vercel.app" }, true],
  ["automated crawler", { userAgent: "Googlebot" }, true],
  ["webdriver browser", { webdriver: true }, true],
  ["embedded frame", { framed: true }, true],
]) {
  test(`${name} does not wake backend`, async t => {
    const { calls } = browser(t, options);
    (await freshModule()).warmBackendOnVisit(production, renderBase);
    assert.equal(calls.length, 0);
  });
}

test("server/build context does not wake backend", async () => {
  (await freshModule()).warmBackendOnVisit(true, renderBase);
});

test("network/storage failures are harmless and do not retry", async t => {
  const { calls, doc } = browser(t, { reject: true, blockedStorage: true });
  const { warmBackendOnVisit } = await freshModule();
  warmBackendOnVisit(true, renderBase);
  await new Promise(resolve => setImmediate(resolve));
  warmBackendOnVisit(true, renderBase);
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(calls.length, 1);
});

test("Oracle or missing API configuration never wakes the unused Render service", async t => {
  const { calls } = browser(t);
  const { warmBackendOnVisit } = await freshModule();
  warmBackendOnVisit(true, "https://gauntlex-api.145-241-223-113.nip.io");
  warmBackendOnVisit(true);
  assert.equal(calls.length, 0);
  warmBackendOnVisit(true, "gauntlex-np5w.onrender.com/");
  assert.equal(calls.length, 1);
});
