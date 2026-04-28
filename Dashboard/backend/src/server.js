require('dotenv').config();
const app                    = require('./app');
const { testConnection }     = require('./config/database');
const { startReminderJob }   = require('./jobs/reminderJob');

const PORT = process.env.PORT || 5000;

async function start() {
  await testConnection();
  app.listen(PORT, () => {
    console.log(`✅ Server running  →  http://localhost:${PORT}`);
    console.log(`   Environment     →  ${process.env.NODE_ENV || 'development'}`);
  });

  // Start background jobs (skip in test)
  if (process.env.NODE_ENV !== 'test') {
    startReminderJob();
  }
}

start();

