const { createRouter } = require('./worker');

// rooms: Map<conferenceId, { router, peers: Map<userId, Peer> }>
// Peer: { transports, producers, consumers, ws, sendTransportId, recvTransportId }
const rooms = new Map();

async function getOrCreateRoom(conferenceId) {
  if (!rooms.has(conferenceId)) {
    const router = await createRouter();
    rooms.set(conferenceId, { router, peers: new Map() });
  }
  return rooms.get(conferenceId);
}

function getRoom(conferenceId) {
  return rooms.get(conferenceId) || null;
}

function createPeer() {
  return {
    transports: new Map(),   // transportId → Transport
    producers: new Map(),    // producerId  → Producer
    consumers: new Map(),    // consumerId  → Consumer
    sendTransportId: null,
    recvTransportId: null,
    ws: null,
  };
}

module.exports = { getOrCreateRoom, getRoom, createPeer };
