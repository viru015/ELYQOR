import { Client, type QueryResult, type QueryResultRow } from "pg";
import type { Env } from "../types.ts";

export function getConnectionString(env: Env): string {
  const cs = env.HYPERDRIVE?.connectionString || env.DATABASE_URL;
  if (!cs) {
    throw new Error("Database binding (HYPERDRIVE or DATABASE_URL) is not configured.");
  }
  return cs;
}

export async function withDb<T>(
  env: Env,
  fn: (client: Client) => Promise<T>,
): Promise<T> {
  const client = new Client({ connectionString: getConnectionString(env) });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end().catch(() => {});
  }
}

export async function dbQuery<R extends QueryResultRow = QueryResultRow>(
  env: Env,
  sql: string,
  params: unknown[] = [],
): Promise<QueryResult<R>> {
  return withDb(env, (client) => client.query<R>(sql, params));
}
