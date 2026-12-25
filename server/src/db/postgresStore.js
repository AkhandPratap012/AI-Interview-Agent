import pg from "pg";
import { DEFAULT_SETTINGS } from "./defaults.js";

const { Pool } = pg;

export async function createPostgresStore(connectionString) {
  const pool = new Pool({ connectionString });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      status TEXT NOT NULL,
      title TEXT,
      score REAL,
      payload JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    );
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS settings (
      id TEXT PRIMARY KEY,
      payload JSONB NOT NULL
    );
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS sessions_updated_at_idx ON sessions (updated_at DESC);`);

  return {
    provider: "postgres",
    async listSessions() {
      const result = await pool.query(
        "SELECT payload FROM sessions ORDER BY updated_at DESC"
      );
      return result.rows.map((row) => row.payload);
    },
    async getSession(id) {
      const result = await pool.query("SELECT payload FROM sessions WHERE id = $1", [id]);
      return result.rows[0]?.payload || null;
    },
    async saveSession(session) {
      await pool.query(
        `INSERT INTO sessions (id, type, status, title, score, payload, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET
           type = EXCLUDED.type,
           status = EXCLUDED.status,
           title = EXCLUDED.title,
           score = EXCLUDED.score,
           payload = EXCLUDED.payload,
           updated_at = EXCLUDED.updated_at`,
        [
          session.id,
          session.type,
          session.status,
          session.title,
          session.score,
          session,
          session.createdAt,
          session.updatedAt,
        ]
      );
      return session;
    },
    async getSettings() {
      const result = await pool.query("SELECT payload FROM settings WHERE id = $1", ["default"]);
      return { ...DEFAULT_SETTINGS, ...(result.rows[0]?.payload || {}) };
    },
    async saveSettings(next) {
      const payload = { ...DEFAULT_SETTINGS, ...next };
      await pool.query(
        `INSERT INTO settings (id, payload) VALUES ($1, $2)
         ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload`,
        ["default", payload]
      );
      return payload;
    },
    async close() {
      await pool.end();
    },
  };
}
