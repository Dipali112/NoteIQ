import pg from 'pg';
import pgvector from 'pgvector/pg';
import { config } from './env.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: config.databaseUrl?.includes('sslmode=require') || config.nodeEnv === 'production'
    ? { rejectUnauthorized: false }
    : false,
});

pool.on('connect', async (client) => {
  try {
    await pgvector.registerTypes(client);
  } catch (err) {
    // pgvector might not be registered yet on initial connection attempt
  }
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client:', err);
});

export const query = (text, params) => pool.query(text, params);
