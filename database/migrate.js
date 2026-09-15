import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runMigration() {
  const dotenvPath = pathToFileURL(path.resolve(__dirname, '../server/node_modules/dotenv/lib/main.js')).href;
  const pgPath = pathToFileURL(path.resolve(__dirname, '../server/node_modules/pg/lib/index.js')).href;

  const dotenv = await import(dotenvPath);
  const pg = await import(pgPath);

  dotenv.config({ path: path.resolve(__dirname, '../.env') });
  dotenv.config({ path: path.resolve(__dirname, '../server/.env') });

  const { Pool } = pg.default || pg;

  const connectionString = process.env.DATABASE_URL || 'postgres://noteiq_user:noteiq_password@localhost:5432/noteiq_db';
  
  console.log('🔄 Connecting to PostgreSQL database...');
  console.log(`📍 Connection URL: ${connectionString.replace(/:[^:@]+@/, ':****@')}`);

  const pool = new Pool({
    connectionString,
    ssl: connectionString?.includes('sslmode=require') || process.env.NODE_ENV === 'production'
      ? { rejectUnauthorized: false }
      : false,
  });

  try {
    const sqlPath = path.join(__dirname, 'init.sql');
    const sqlContent = fs.readFileSync(sqlPath, 'utf8');

    console.log('📜 Executing database initialization schema...');
    await pool.query(sqlContent);
    console.log('✅ Database schema migration completed successfully!');
  } catch (err) {
    console.error('❌ Migration error:', err.message);
  } finally {
    await pool.end();
  }
}

runMigration();
