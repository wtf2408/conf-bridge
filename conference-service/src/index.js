require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const { initDb } = require('./db');
const { setupChatWs } = require('./ws/chat');
const conferencesRouter = require('./routes/conferences');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/conferences', conferencesRouter);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const server = http.createServer(app);

async function start() {
  await initDb();
  await setupChatWs(server);
  server.listen(8002, () => console.log('conference-service listening on :8002'));
}

start().catch(err => {
  console.error('Failed to start conference-service:', err);
  process.exit(1);
});
