const mediasoup = require('mediasoup');
const config = require('./config');

let worker;

async function getWorker() {
  if (!worker) {
    worker = await mediasoup.createWorker(config.worker);
    worker.on('died', () => {
      console.error('mediasoup worker died, restarting...');
      worker = null;
    });
  }
  return worker;
}

async function createRouter() {
  const w = await getWorker();
  return w.createRouter({ mediaCodecs: config.router.mediaCodecs });
}

module.exports = { createRouter };
