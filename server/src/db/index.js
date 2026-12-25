import { createJsonStore } from "./jsonStore.js";
import { createMongoStore } from "./mongoStore.js";
import { createPostgresStore } from "./postgresStore.js";

function resolveProvider() {
  const forced = (process.env.DB_PROVIDER || "").trim().toLowerCase();
  if (forced === "mongodb" || forced === "postgres" || forced === "json") {
    return forced;
  }
  if (process.env.MONGODB_URI) return "mongodb";
  if (process.env.DATABASE_URL || process.env.POSTGRES_URL) return "postgres";
  return "json";
}

export async function createStore() {
  const provider = resolveProvider();

  if (provider === "mongodb") {
    if (!process.env.MONGODB_URI) {
      throw new Error("DB_PROVIDER=mongodb but MONGODB_URI is missing.");
    }
    return createMongoStore(process.env.MONGODB_URI);
  }

  if (provider === "postgres") {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) {
      throw new Error("DB_PROVIDER=postgres but DATABASE_URL or POSTGRES_URL is missing.");
    }
    return createPostgresStore(url);
  }

  return createJsonStore();
}
