import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_SETTINGS } from "./defaults.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../../data");
const DATA_FILE = path.join(DATA_DIR, "store.json");

async function readStore() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return {
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
    };
  } catch (error) {
    if (error.code === "ENOENT") {
      return { sessions: [], settings: { ...DEFAULT_SETTINGS } };
    }
    throw error;
  }
}

async function writeStore(store) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(store, null, 2));
}

export async function createJsonStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });

  return {
    provider: "json",
    async listSessions() {
      const store = await readStore();
      return [...store.sessions].sort(
        (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
      );
    },
    async getSession(id) {
      const store = await readStore();
      return store.sessions.find((session) => session.id === id) || null;
    },
    async saveSession(session) {
      const store = await readStore();
      const index = store.sessions.findIndex((item) => item.id === session.id);
      if (index >= 0) store.sessions[index] = session;
      else store.sessions.push(session);
      await writeStore(store);
      return session;
    },
    async getSettings() {
      const store = await readStore();
      return store.settings;
    },
    async saveSettings(settings) {
      const store = await readStore();
      store.settings = { ...DEFAULT_SETTINGS, ...settings };
      await writeStore(store);
      return store.settings;
    },
  };
}
