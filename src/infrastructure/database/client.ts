import "server-only";

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { getServerEnv } from "@/config/env";
import * as schema from "@/infrastructure/database/schema";

const { DATABASE_URL } = getServerEnv();
const sql = neon(DATABASE_URL);

export const db = drizzle(sql, { schema });
export type Database = typeof db;
