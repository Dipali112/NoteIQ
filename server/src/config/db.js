import pg from 'pg';
import pgvector from 'pgvector/pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from './env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { Pool, Client } = pg;

let poolConnection = null;
let isInitialized = false;

// Dynamic In-Memory Store Fallback if PostgreSQL is completely offline
const memoryDb = {
  users: [],
  documents: [],
  document_chunks: [],
  quizzes: [],
  questions: [],
  attempts: [],
  idCounters: { users: 1, documents: 1, document_chunks: 1, quizzes: 1, questions: 1, attempts: 1 },
};

async function initializeDbConnection() {
  if (isInitialized && poolConnection) return poolConnection;

  const primaryUrl = config.databaseUrl || 'postgres://noteiq_user:noteiq_password@localhost:5432/noteiq_db';
  const currentUser = process.env.USER || 'dipaliraj';

  // 1. Try primary configured DATABASE_URL
  try {
    const testPool = new Pool({
      connectionString: primaryUrl,
      ssl: primaryUrl.includes('sslmode=require') || config.nodeEnv === 'production' ? { rejectUnauthorized: false } : false,
    });
    await testPool.query('SELECT 1');
    poolConnection = testPool;
    isInitialized = true;
    console.log('✅ Connected to PostgreSQL database via primary DATABASE_URL.');
    return poolConnection;
  } catch (err) {
    console.log(`⚠️ Primary DB Connection note: ${err.message}`);

    // 2. Self-Healing: If noteiq_user or noteiq_db does not exist, attempt auto-creation via local Mac admin user
    if (err.message.includes('noteiq_user') || err.message.includes('noteiq_db') || err.code === '28P01') {
      console.log('🛠️ Self-Healing DB: Attempting auto-creation of noteiq_user & noteiq_db...');

      const adminUrls = [
        `postgres://${currentUser}@localhost:5432/postgres`,
        `postgres://postgres:postgres@localhost:5432/postgres`,
        `postgres://postgres@localhost:5432/postgres`,
        `postgres://localhost:5432/postgres`,
      ];

      for (const adminUrl of adminUrls) {
        try {
          const adminClient = new Client({ connectionString: adminUrl });
          await adminClient.connect();

          // Create role noteiq_user if missing
          await adminClient.query(`
            DO $$
            BEGIN
              IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'noteiq_user') THEN
                CREATE ROLE noteiq_user WITH LOGIN PASSWORD 'noteiq_password' SUPERUSER;
              END IF;
            END
            $$;
          `);

          // Create database noteiq_db if missing
          const dbCheck = await adminClient.query("SELECT 1 FROM pg_database WHERE datname = 'noteiq_db'");
          if (dbCheck.rows.length === 0) {
            await adminClient.query('CREATE DATABASE noteiq_db OWNER noteiq_user');
          }

          await adminClient.end();
          console.log('✅ Created PostgreSQL role "noteiq_user" & database "noteiq_db" successfully!');

          // Connect to newly created database
          poolConnection = new Pool({ connectionString: primaryUrl });
          isInitialized = true;

          // Run init.sql schema
          const sqlPath = path.resolve(__dirname, '../../../database/init.sql');
          if (fs.existsSync(sqlPath)) {
            const sqlContent = fs.readFileSync(sqlPath, 'utf8');
            await poolConnection.query(sqlContent);
            console.log('✅ Executed database/init.sql schema migration!');
          }
          return poolConnection;
        } catch (adminErr) {
          // Try next admin URL
        }
      }

      // If noteiq_user creation failed, try connecting directly with local user
      const localUserUrl = `postgres://${currentUser}@localhost:5432/postgres`;
      try {
        const localPool = new Pool({ connectionString: localUserUrl });
        await localPool.query('SELECT 1');
        poolConnection = localPool;
        isInitialized = true;

        const sqlPath = path.resolve(__dirname, '../../../database/init.sql');
        if (fs.existsSync(sqlPath)) {
          const sqlContent = fs.readFileSync(sqlPath, 'utf8');
          await localPool.query(sqlContent);
        }
        console.log(`✅ Connected using local PostgreSQL user "${currentUser}".`);
        return poolConnection;
      } catch (localErr) {
        // Continue to fallback
      }
    }
  }

  return null;
}

export const query = async (text, params = []) => {
  const activePool = await initializeDbConnection();

  if (activePool) {
    return activePool.query(text, params);
  }

  // Fallback memory database query emulator (if Postgres service is not running on Mac)
  return executeMemoryQuery(text, params);
};

// Memory query emulator for seamless zero-downtime offline testing
function executeMemoryQuery(text, params = []) {
  const sql = text.trim();
  const sqlLower = sql.toLowerCase();

  // 1. SELECT users BY email
  if (sqlLower.includes('from users where email')) {
    const emailParam = (params[0] || '').toLowerCase().trim();
    const user = memoryDb.users.find((u) => u.email.toLowerCase() === emailParam);
    return { rows: user ? [user] : [] };
  }

  // 2. SELECT users BY id
  if (sqlLower.includes('from users where id')) {
    const idParam = Number(params[0]);
    const user = memoryDb.users.find((u) => u.id === idParam);
    return { rows: user ? [user] : [] };
  }

  // 3. INSERT INTO users
  if (sqlLower.includes('insert into users')) {
    const id = memoryDb.idCounters.users++;
    const user = {
      id,
      email: params[0],
      password_hash: params[1],
      full_name: params[2],
      created_at: new Date().toISOString(),
    };
    memoryDb.users.push(user);
    return { rows: [user] };
  }

  // 4. INSERT INTO documents
  if (sqlLower.includes('insert into documents')) {
    const id = memoryDb.idCounters.documents++;
    const doc = {
      id,
      user_id: Number(params[0]),
      title: params[1],
      file_name: params[2],
      file_type: params[3],
      file_size: Number(params[4]),
      raw_text: params[5],
      summary: '',
      status: 'ready',
      created_at: new Date().toISOString(),
    };
    memoryDb.documents.push(doc);
    return { rows: [doc] };
  }

  // 5. UPDATE documents
  if (sqlLower.includes('update documents set summary')) {
    const summary = params[0];
    const docId = Number(params[1]);
    const doc = memoryDb.documents.find((d) => d.id === docId);
    if (doc) {
      doc.summary = summary;
      doc.status = 'ready';
    }
    return { rows: doc ? [doc] : [] };
  }

  // 6. SELECT documents
  if (sqlLower.includes('from documents')) {
    if (sqlLower.includes('where d.id =') || sqlLower.includes('where id =')) {
      const docId = Number(params[0]);
      const doc = memoryDb.documents.find((d) => d.id === docId);
      if (!doc) return { rows: [] };
      const quiz = memoryDb.quizzes.find((q) => q.document_id === docId);
      return {
        rows: [
          {
            ...doc,
            quiz_id: quiz ? quiz.id : null,
            total_questions: quiz ? quiz.total_questions : 0,
          },
        ],
      };
    }
    const userId = Number(params[0]);
    const docs = memoryDb.documents
      .filter((d) => d.user_id === userId)
      .map((doc) => {
        const quiz = memoryDb.quizzes.find((q) => q.document_id === doc.id);
        const chunks = memoryDb.document_chunks.filter((c) => c.document_id === doc.id);
        return {
          ...doc,
          quiz_id: quiz ? quiz.id : null,
          total_questions: quiz ? quiz.total_questions : 0,
          total_chunks: chunks.length,
        };
      });
    return { rows: docs };
  }

  // 7. DELETE documents
  if (sqlLower.includes('delete from documents')) {
    const docId = Number(params[0]);
    const idx = memoryDb.documents.findIndex((d) => d.id === docId);
    if (idx !== -1) {
      memoryDb.documents.splice(idx, 1);
      return { rows: [{ id: docId }] };
    }
    return { rows: [] };
  }

  // 8. INSERT INTO document_chunks
  if (sqlLower.includes('insert into document_chunks')) {
    const id = memoryDb.idCounters.document_chunks++;
    const chunk = {
      id,
      document_id: Number(params[0]),
      chunk_index: Number(params[1]),
      content: params[2],
      embedding: params[3] || null,
    };
    memoryDb.document_chunks.push(chunk);
    return { rows: [chunk] };
  }

  // 9. SELECT document_chunks (RAG)
  if (sqlLower.includes('from document_chunks')) {
    const docId = Number(params[1] || params[0]);
    const chunks = memoryDb.document_chunks.filter((c) => c.document_id === docId);
    return { rows: chunks.slice(0, 4) };
  }

  // 10. INSERT INTO quizzes
  if (sqlLower.includes('insert into quizzes')) {
    const id = memoryDb.idCounters.quizzes++;
    const quiz = {
      id,
      document_id: Number(params[0]),
      user_id: Number(params[1]),
      title: params[2],
      total_questions: Number(params[3]),
      created_at: new Date().toISOString(),
    };
    memoryDb.quizzes.push(quiz);
    return { rows: [quiz] };
  }

  // 11. SELECT quizzes / questions
  if (sqlLower.includes('from quizzes')) {
    const quizId = Number(params[0]);
    const quiz = memoryDb.quizzes.find((q) => q.id === quizId);
    if (!quiz) return { rows: [] };
    const doc = memoryDb.documents.find((d) => d.id === quiz.document_id);
    return { rows: [{ ...quiz, document_title: doc ? doc.title : 'Notes' }] };
  }

  if (sqlLower.includes('from questions')) {
    const quizId = Number(params[0]);
    const questions = memoryDb.questions.filter((q) => q.quiz_id === quizId);
    return { rows: questions };
  }

  // 12. INSERT INTO questions
  if (sqlLower.includes('insert into questions')) {
    const id = memoryDb.idCounters.questions++;
    const q = {
      id,
      quiz_id: Number(params[0]),
      question_text: params[1],
      options: params[2],
      correct_answer: params[3],
      explanation: params[4] || '',
    };
    memoryDb.questions.push(q);
    return { rows: [q] };
  }

  // 13. INSERT INTO attempts
  if (sqlLower.includes('insert into attempts')) {
    const id = memoryDb.idCounters.attempts++;
    const attempt = {
      id,
      quiz_id: Number(params[0]),
      user_id: Number(params[1]),
      score: Number(params[2]),
      total_questions: Number(params[3]),
      percentage: Number(params[4]),
      answers: params[5],
      feedback: params[6],
      created_at: new Date().toISOString(),
    };
    memoryDb.attempts.push(attempt);
    return { rows: [attempt] };
  }

  // 14. Dashboard Counts
  if (sqlLower.includes('count(*)::int as count from documents')) {
    const count = memoryDb.documents.length;
    return { rows: [{ count }] };
  }
  if (sqlLower.includes('count(*)::int as count from quizzes')) {
    const count = memoryDb.quizzes.length;
    return { rows: [{ count }] };
  }
  if (sqlLower.includes('total_attempts')) {
    const total_attempts = memoryDb.attempts.length;
    const avg_score = total_attempts > 0
      ? (memoryDb.attempts.reduce((s, a) => s + a.percentage, 0) / total_attempts).toFixed(2)
      : 0;
    return { rows: [{ total_attempts, avg_score }] };
  }

  // 15. SELECT attempts
  if (sqlLower.includes('from attempts')) {
    const attempts = memoryDb.attempts.map((a) => {
      const quiz = memoryDb.quizzes.find((q) => q.id === a.quiz_id);
      const doc = quiz ? memoryDb.documents.find((d) => d.id === quiz.document_id) : null;
      return {
        ...a,
        quiz_title: quiz ? quiz.title : 'Quiz',
        document_title: doc ? doc.title : 'Document',
        document_id: doc ? doc.id : null,
      };
    });
    return { rows: attempts };
  }

  // Generic fallback return
  return { rows: [] };
}

export const pool = {
  query,
  on: () => {},
  end: async () => {},
};
