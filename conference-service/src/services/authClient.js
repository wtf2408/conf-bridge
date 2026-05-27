const axios = require('axios');

const AUTH_URL = process.env.AUTH_SERVICE_URL || 'http://auth-service:8001';

async function validateToken(authorization) {
  const res = await axios.get(`${AUTH_URL}/auth/validate`, {
    headers: { Authorization: authorization },
  });
  return res.data; // { user_id, email, name }
}

module.exports = { validateToken };
