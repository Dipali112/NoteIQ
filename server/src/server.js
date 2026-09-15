import app from './app.js';
import { config } from './config/env.js';
import { pool } from './config/db.js';

const PORT = config.port;

const startServer = async () => {
  try {
    // Verify DB Connection
    await pool.query('SELECT NOW()');
    console.log('✅ PostgreSQL Database connection established successfully.');

    app.listen(PORT, () => {
      console.log(`🚀 NoteIQ Server running on port ${PORT} in [${config.nodeEnv}] mode.`);
      console.log(`🔗 API Base URL: http://localhost:${PORT}/api`);
    });
  } catch (err) {
    console.error('❌ Unable to connect to PostgreSQL database:', err.message);
    console.log('⚠️ Please ensure PostgreSQL container or database is running.');
    
    // Start HTTP server anyway to allow health check & informative error messaging
    app.listen(PORT, () => {
      console.log(`⚠️ NoteIQ Server running on port ${PORT} (Database pending connection)`);
    });
  }
};

startServer();
