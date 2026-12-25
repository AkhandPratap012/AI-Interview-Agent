import { MongoClient } from "mongodb";
import { DEFAULT_SETTINGS } from "./defaults.js";

export async function createMongoStore(uri) {
  const client = new MongoClient(uri);
  await client.connect();
  const dbName = (() => {
    try {
      const cleaned = uri.replace(/^mongodb\+srv/, "https").replace(/^mongodb/, "https");
      return new URL(cleaned).pathname.replace("/", "") || "interview_agent";
    } catch {
      return "interview_agent";
    }
  })();
  const db = client.db(dbName);
  const sessions = db.collection("sessions");
  const settings = db.collection("settings");
  await sessions.createIndex({ updatedAt: -1 });
  await sessions.createIndex({ type: 1, status: 1 });

  return {
    provider: "mongodb",
    async listSessions() {
      return sessions.find({}, { projection: { _id: 0 } }).sort({ updatedAt: -1 }).toArray();
    },
    async getSession(id) {
      return sessions.findOne({ id }, { projection: { _id: 0 } });
    },
    async saveSession(session) {
      await sessions.updateOne({ id: session.id }, { $set: session }, { upsert: true });
      return session;
    },
    async getSettings() {
      const doc = await settings.findOne({ id: "default" }, { projection: { _id: 0 } });
      return { ...DEFAULT_SETTINGS, ...(doc?.payload || {}) };
    },
    async saveSettings(next) {
      const payload = { ...DEFAULT_SETTINGS, ...next };
      await settings.updateOne(
        { id: "default" },
        { $set: { id: "default", payload } },
        { upsert: true }
      );
      return payload;
    },
    async close() {
      await client.close();
    },
  };
}
