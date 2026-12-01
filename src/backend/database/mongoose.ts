import "server-only";

import mongoose from "mongoose";
import { getDatabaseEnv } from "@/config/env";

type MongooseCache = {
  connection: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalWithMongoose = globalThis as typeof globalThis & { mongooseCache?: MongooseCache };
const cache = (globalWithMongoose.mongooseCache ??= { connection: null, promise: null });

export async function connectDatabase(): Promise<typeof mongoose> {
  const env = getDatabaseEnv();
  if (!env.MONGODB_URI) throw new Error("MongoDB is not configured.");
  if (cache.connection) return cache.connection;

  if (!cache.promise) {
    const isSrvUri = env.MONGODB_URI.startsWith("mongodb+srv://");
    const useTls = env.MONGODB_TLS
      ? env.MONGODB_TLS === "true"
      : env.NODE_ENV === "production" || isSrvUri;
    cache.promise = mongoose
      .connect(env.MONGODB_URI, {
        maxPoolSize: 10,
        minPoolSize: 0,
        serverSelectionTimeoutMS: 5_000,
        connectTimeoutMS: 10_000,
        socketTimeoutMS: 45_000,
        autoIndex: env.NODE_ENV !== "production",
        tls: useTls,
      })
      .catch((error: unknown) => {
        cache.promise = null;
        throw error;
      });
  }

  cache.connection = await cache.promise;
  return cache.connection;
}
