const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');
const { validateToken } = require('../services/authClient');
const { getRedis } = require('../redis');

// rooms: Map<conferenceId, Map<userId, WebSocket>>
const rooms = new Map();

function getRoomClients(confId) {
  if (!rooms.has(confId)) rooms.set(confId, new Map());
  return rooms.get(confId);
}

function broadcast(confId, data, excludeUserId = null) {
  const clients = getRoomClients(confId);
  const payload = JSON.stringify(data);
  for (const [uid, ws] of clients) {
    if (uid !== excludeUserId && ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

async function setupChatWs(server) {
  const wss = new WebSocket.Server({ noServer: true });

  server.on('upgrade', async (req, socket, head) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const match = url.pathname.match(/^\/api\/conferences\/([^/]+)\/chat$/);
    if (!match) return;

    const confId = match[1];
    const token = url.searchParams.get('token');
    if (!token) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    let user;
    try {
      user = await validateToken(`Bearer ${token}`);
    } catch {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req, { confId, user });
    });
  });

  wss.on('connection', async (ws, req, { confId, user }) => {
    const clients = getRoomClients(confId);
    clients.set(user.user_id, ws);

    // Send chat history (last 50)
    const redis = await getRedis();
    const rawMessages = await redis.lRange(`room:${confId}:chat`, 0, 49);
    const history = rawMessages.map(m => JSON.parse(m)).reverse();
    ws.send(JSON.stringify({ type: 'history', messages: history }));

    // Notify others
    broadcast(confId, { type: 'user_joined', user: { id: user.user_id, name: user.name } }, user.user_id);

    ws.on('message', async (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }

      if (msg.type === 'message' && msg.text) {
        const entry = {
          id: uuidv4(),
          user_id: user.user_id,
          name: user.name,
          text: msg.text,
          timestamp: new Date().toISOString(),
        };
        await redis.lPush(`room:${confId}:chat`, JSON.stringify(entry));
        await redis.lTrim(`room:${confId}:chat`, 0, 199);
        await redis.expire(`room:${confId}:chat`, 72 * 3600);

        broadcast(confId, { type: 'message', ...entry });
      }
    });

    ws.on('close', () => {
      clients.delete(user.user_id);
      broadcast(confId, { type: 'user_left', user_id: user.user_id });
    });
  });

  return wss;
}

module.exports = { setupChatWs, broadcast };
