const WebSocket = require('ws');
const axios = require('axios');
const config = require('../mediasoup/config');
const { getOrCreateRoom, createPeer } = require('../mediasoup/rooms');

const AUTH_URL = process.env.AUTH_SERVICE_URL || 'http://auth-service:8001';

async function validateToken(token) {
  const res = await axios.get(`${AUTH_URL}/auth/validate`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data;
}

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function broadcastToPeers(room, data, excludeUserId) {
  for (const [uid, peer] of room.peers) {
    if (uid !== excludeUserId && peer.ws) {
      send(peer.ws, data);
    }
  }
}

function setupSignalingWs(server) {
  const wss = new WebSocket.Server({ noServer: true });

  server.on('upgrade', async (req, socket, head) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const match = url.pathname.match(/^\/media\/([^/]+)$/);
    if (!match) return;

    const conferenceId = match[1];
    const token = url.searchParams.get('token');

    if (!token) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    let user;
    try {
      user = await validateToken(token);
    } catch {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req, { conferenceId, user });
    });
  });

  wss.on('connection', async (ws, req, { conferenceId, user }) => {
    const userId = user.user_id;
    console.log(`[media] user ${userId} connected to room ${conferenceId}`);

    const room = await getOrCreateRoom(conferenceId);
    if (!room.peers.has(userId)) {
      room.peers.set(userId, createPeer());
    }
    const peer = room.peers.get(userId);
    peer.ws = ws;

    ws.on('message', async (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }

      try {
        await handleMessage(ws, room, peer, userId, conferenceId, msg);
      } catch (err) {
        console.error(`[media] error handling ${msg.type}:`, err.message);
        send(ws, { type: 'error', message: err.message });
      }
    });

    ws.on('close', () => {
      console.log(`[media] user ${userId} disconnected from ${conferenceId}`);
      for (const t of peer.transports.values()) t.close();
      room.peers.delete(userId);

      for (const [, prod] of peer.producers) {
        broadcastToPeers(room, { type: 'producer-closed', producerId: prod.id, userId }, userId);
      }
    });
  });

  return wss;
}

async function handleMessage(ws, room, peer, userId, conferenceId, msg) {
  const { router } = room;

  switch (msg.type) {
    case 'join': {
      send(ws, { type: 'joined', routerRtpCapabilities: router.rtpCapabilities });
      break;
    }

    case 'create-transport': {
      const transport = await router.createWebRtcTransport(config.webRtcTransport);
      peer.transports.set(transport.id, transport);

      if (msg.direction === 'send') {
        peer.sendTransportId = transport.id;
      } else {
        peer.recvTransportId = transport.id;
      }

      send(ws, {
        type: 'transport-created',
        transportId: transport.id,
        iceParameters: transport.iceParameters,
        iceCandidates: transport.iceCandidates,
        dtlsParameters: transport.dtlsParameters,
        direction: msg.direction,
      });
      break;
    }

    case 'connect-transport': {
      const transport = peer.transports.get(msg.transportId);
      if (!transport) throw new Error('Transport not found');
      await transport.connect({ dtlsParameters: msg.dtlsParameters });
      send(ws, { type: 'transport-connected', transportId: msg.transportId });
      break;
    }

    case 'produce': {
      const transport = peer.transports.get(msg.transportId);
      if (!transport) throw new Error('Transport not found');

      const producer = await transport.produce({ kind: msg.kind, rtpParameters: msg.rtpParameters });
      peer.producers.set(producer.id, producer);

      producer.on('transportclose', () => peer.producers.delete(producer.id));

      send(ws, { type: 'produced', producerId: producer.id });

      broadcastToPeers(room, {
        type: 'new-producer',
        producerId: producer.id,
        userId,
        kind: producer.kind,
      }, userId);
      break;
    }

    case 'consume': {
      const producer = findProducer(room, msg.producerId);
      if (!producer) throw new Error('Producer not found');

      if (!router.canConsume({ producerId: producer.id, rtpCapabilities: msg.rtpCapabilities })) {
        throw new Error('Cannot consume this producer');
      }

      // Use the dedicated recv transport
      const recvTransport = peer.recvTransportId
        ? peer.transports.get(peer.recvTransportId)
        : null;

      if (!recvTransport) throw new Error('No recv transport. Create one with direction=recv first.');

      const consumer = await recvTransport.consume({
        producerId: producer.id,
        rtpCapabilities: msg.rtpCapabilities,
        paused: true,
      });

      peer.consumers.set(consumer.id, consumer);
      consumer.on('transportclose', () => peer.consumers.delete(consumer.id));
      consumer.on('producerclose', () => {
        peer.consumers.delete(consumer.id);
        send(ws, { type: 'consumer-closed', consumerId: consumer.id });
      });

      send(ws, {
        type: 'consumer-created',
        consumerId: consumer.id,
        producerId: producer.id,
        kind: consumer.kind,
        rtpParameters: consumer.rtpParameters,
        userId: findProducerUserId(room, producer.id),
      });
      break;
    }

    case 'resume-consumer': {
      const consumer = peer.consumers.get(msg.consumerId);
      if (!consumer) throw new Error('Consumer not found');
      await consumer.resume();
      send(ws, { type: 'consumer-resumed', consumerId: msg.consumerId });
      break;
    }

    case 'get-producers': {
      const producers = [];
      for (const [uid, p] of room.peers) {
        if (uid === userId) continue;
        for (const [, prod] of p.producers) {
          producers.push({ producerId: prod.id, userId: uid, kind: prod.kind });
        }
      }
      send(ws, { type: 'producers-list', producers });
      break;
    }

    default:
      console.warn('[media] unknown message type:', msg.type);
  }
}

function findProducer(room, producerId) {
  for (const peer of room.peers.values()) {
    if (peer.producers.has(producerId)) return peer.producers.get(producerId);
  }
  return null;
}

function findProducerUserId(room, producerId) {
  for (const [uid, peer] of room.peers) {
    if (peer.producers.has(producerId)) return uid;
  }
  return null;
}

module.exports = { setupSignalingWs };
