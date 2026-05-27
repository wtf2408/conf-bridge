const { validateToken } = require('../services/authClient');

async function requireAuth(req, res, next) {
  const authorization = req.headers['authorization'];
  if (!authorization) return res.status(401).json({ error: 'Missing Authorization header' });
  try {
    req.user = await validateToken(authorization);
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized' });
  }
}

module.exports = { requireAuth };
