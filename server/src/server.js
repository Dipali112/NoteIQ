import app from './app.js';
import { config } from './config/env.js';
import { pool } from './config/db.js';

let PORT = parseInt(process.env.PORT || config.port || 5001, 10);

const startServer = async () => {
  try {
    // Verify Database Connection
    await pool.query('SELECT NOW()');
    console.log('✅ PostgreSQL Database connection established successfully.');
  } catch (err) {
    console.log('⚠️ Database connection note:', err.message);
    console.log('💡 NoteIQ running with dynamic fallback enabled.');
  }

  const server = app.listen(PORT, () => {
    console.log(`🚀 NoteIQ Server running on port ${PORT} in [${config.nodeEnv}] mode.`);
    console.log(`🔗 API Base URL: http://localhost:${PORT}/api`);
  });

  // Handle port in use (EADDRINUSE) gracefully by switching to PORT + 1
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`⚠️ Port ${PORT} is occupied. Switching automatically to port ${PORT + 1}...`);
      PORT += 1;
      setTimeout(() => {
        server.close();
        app.listen(PORT, () => {
          console.log(`🚀 NoteIQ Server running on fallback port ${PORT} in [${config.nodeEnv}] mode.`);
          console.log(`🔗 API Base URL: http://localhost:${PORT}/api`);
        });
      }, 500);
    } else {
      console.error('Server error:', err);
    }
  });
};

startServer();
