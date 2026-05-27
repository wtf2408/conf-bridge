const express = require('express');
const { v4: uuidv4 } = require('uuid');
const axios = require('axios');
const { pool } = require('../db');
const { getRedis } = require('../redis');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const AI_URL = process.env.AI_SERVICE_URL || 'http://ai-service:8004';

// POST /api/conferences
router.post('/', requireAuth, async (req, res) => {
  const { title, scheduled_at } = req.body;
  if (!title) return res.status(400).json({ error: 'title is required' });

  const id = uuidv4();
  const { user_id } = req.user;

  try {
    const result = await pool.query(
      `INSERT INTO conferences (id, title, host_id, scheduled_at, started_at)
       VALUES ($1, $2, $3, $4, NOW()) RETURNING *`,
      [id, title, user_id, scheduled_at || null]
    );
    const conference = result.rows[0];

    const redis = await getRedis();
    await redis.set(
      `room:${id}:state`,
      JSON.stringify({ host_id: user_id, started_at: conference.started_at }),
      { EX: 72 * 3600 }
    );

    res.status(201).json(conference);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/conferences/my
router.get('/my', requireAuth, async (req, res) => {
  const { user_id } = req.user;
  try {
    const result = await pool.query(
      `SELECT DISTINCT c.* FROM conferences c
       LEFT JOIN participants p ON p.conference_id = c.id
       WHERE c.host_id = $1 OR p.user_id = $1
       ORDER BY c.created_at DESC`,
      [user_id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/conferences/:id
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('SELECT * FROM conferences WHERE id = $1', [id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Not found' });

    const redis = await getRedis();
    const members = await redis.sMembers(`room:${id}:participants`);

    res.json({ ...result.rows[0], participants: members });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/conferences/:id/join
router.post('/:id/join', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { user_id, name } = req.user;

  try {
    const conf = await pool.query('SELECT * FROM conferences WHERE id = $1', [id]);
    if (!conf.rows.length) return res.status(404).json({ error: 'Not found' });
    if (conf.rows[0].ended_at) return res.status(410).json({ error: 'Conference ended' });

    // Upsert participant
    await pool.query(
      `INSERT INTO participants (id, conference_id, user_id)
       VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [uuidv4(), id, user_id]
    );

    const redis = await getRedis();
    await redis.sAdd(`room:${id}:participants`, user_id);
    await redis.expire(`room:${id}:participants`, 72 * 3600);

    const rawMessages = await redis.lRange(`room:${id}:chat`, 0, 49);
    const chat_history = rawMessages.map(m => JSON.parse(m)).reverse();

    res.json({ conference: conf.rows[0], chat_history });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/conferences/:id/end
router.post('/:id/end', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { user_id } = req.user;

  try {
    const conf = await pool.query('SELECT * FROM conferences WHERE id = $1', [id]);
    if (!conf.rows.length) return res.status(404).json({ error: 'Not found' });
    if (conf.rows[0].host_id !== user_id) return res.status(403).json({ error: 'Forbidden' });

    await pool.query('UPDATE conferences SET ended_at = NOW() WHERE id = $1', [id]);

    // Notify AI service to process recording
    try {
      await axios.post(`${AI_URL}/ai/process`, { conference_id: id });
    } catch (aiErr) {
      console.warn('AI service notification failed:', aiErr.message);
    }

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/conferences/:id/summary
router.get('/:id/summary', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('SELECT * FROM ai_summaries WHERE conference_id = $1', [id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Summary not available' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
