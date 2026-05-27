const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS conferences (
      id UUID PRIMARY KEY,
      title VARCHAR NOT NULL,
      host_id VARCHAR NOT NULL,
      scheduled_at TIMESTAMP,
      started_at TIMESTAMP,
      ended_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS participants (
      id UUID PRIMARY KEY,
      conference_id UUID NOT NULL REFERENCES conferences(id),
      user_id VARCHAR NOT NULL,
      joined_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS ai_summaries (
      id UUID PRIMARY KEY,
      conference_id UUID NOT NULL UNIQUE REFERENCES conferences(id),
      transcript TEXT,
      summary TEXT,
      decisions JSONB,
      action_items JSONB,
      key_numbers JSONB,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);
}

module.exports = { pool, initDb };
