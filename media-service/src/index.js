require('dotenv').config();
const http = require('http');
const express = require('express');
const { setupSignalingWs } = require('./ws/signaling');

const app = express();
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const server = http.createServer(app);

setupSignalingWs(server);

server.listen(8003, '0.0.0.0', () => {
  console.log('media-service listening on :8003');
});
