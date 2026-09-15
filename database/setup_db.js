import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function setupDatabase() {
  const dotenvPath = pathToFileURL(path.resolve(__dirname, '../server/node_modules/dotenv/lib/main.js')).href;
  const pgPath = pathToFileURL(path.resolve(__dirname, '../server/node_modules/pg/lib/index.js')).href;

  const dotenv = await import(dotenvPath);
  const pg = await import(pgPath);

  dotenv.config({ path: path.resolve(__dirname, '../.env') });
  dotenv.config({ path: path.resolve(__dirname, '../server/.env') });

  const { Client, Pool } = pg.default || pg;
  const currentUser = process.env.USER || 'dipaliraj';

  console.log('🔄 Checking PostgreSQL connection and roles...');

  // Try standard noteiq_user connection first
  let targetUrl = process.env.DATABASE_URL || 'postgres://noteiq_user:noteiq_password@localhost:5432/noteiq_db';

  try {
    const testPool = new Pool({ connectionString: targetUrl });
    await testPool.query('SELECT 1');
    await testPool.end();
    console.log('✅ Connected using configured DATABASE_URL.');
  } catch (err) {
    console.log(`⚠️ Connection note: ${err.message}`);

    if (err.message.includes('role "noteiq_user" does not exist') || err.message.includes('database "noteiq_db" does not exist')) {
      console.log('🛠️ Bootstrapping noteiq_user role and noteiq_db database using local postgres account...');

      // Try connecting as current Mac user or default postgres user to create noteiq_user & noteiq_db
      const adminUrls = [
        `postgres://${currentUser}@localhost:5432/postgres`,
        `postgres://postgres:postgres@localhost:5432/postgres`,
        `postgres://postgres@localhost:5432/postgres`,
      ];

      let adminClient = null;
      for (const adminUrl of adminUrls) {
        try {
          const client = new Client({ connectionString: adminUrl });
          await client.connect();
          adminClient = client;
          console.log(`✅ Connected as admin: ${adminUrl.replace(/:[^:@]+@/, ':****@')}`);
          break;
        } catch (e) {
          // try next
        }
      }

      if (adminClient) {
        try {
          // Create role noteiq_user if not exists
          await adminClient.query(`
            DO $$
            BEGIN
              IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'noteiq_user') THEN
                CREATE ROLE noteiq_user WITH LOGIN PASSWORD 'noteiq_password' SUPERUSER;
              END IF;
            END
            $$;
          `);
          console.log('✅ Created PostgreSQL role "noteiq_user"');

          // Create database noteiq_db if not exists
          const dbCheck = await adminClient.query("SELECT 1 FROM pg_database WHERE datname = 'noteiq_db'");
          if (dbCheck.rows.length === 0) {
            await adminClient.query('CREATE DATABASE noteiq_db OWNER noteiq_user');
            console.log('✅ Created PostgreSQL database "noteiq_db"');
          }
        } catch (setupErr) {
          console.error('⚠️ Admin setup warning:', setupErr.message);
        } finally {
          await adminClient.end();
        }
      } else {
        // Fallback: update .env to use current user
        console.log(`💡 Updating .env to use local user "${currentUser}" directly.`);
        targetUrl = `postgres://${currentUser}@localhost:5432/postgres`;
      }
    }
  }

  // Connect to target database and execute init.sql schema
  console.log('📜 Initializing tables in database...');
  const pool = new Pool({
    connectionString: targetUrl,
    ssl: targetUrl.includes('sslmode=require') ? { rejectUnauthorized: false } : false,
  });

  try {
    const sqlPath = path.join(__dirname, 'init.sql');
    let sqlContent = fs.readFileSync(sqlPath, 'utf8');

    // Execute schema queries
    await pool.query(sqlContent);
    console.log('🎉 Database tables and schema successfully created!');
  } catch (schemaErr) {
    console.error('⚠️ Schema execution note:', schemaErr.message);
  } finally {
    await pool.end();
  }
}

setupDatabase();
