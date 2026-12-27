import pg from 'pg';
import { readFile } from 'node:fs/promises';

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

// Siempre con parámetros ($1, $2...) para evitar inyección SQL
export const query = async (sql, params) => (await pool.query(sql, params)).rows;

export async function crearTablas() {
  await pool.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
}
