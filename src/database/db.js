const { Pool } = require("pg");

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing.");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL.includes("localhost")
    ? false
    : { rejectUnauthorized: false }
});

async function query(text, params = []) {
  return pool.query(text, params);
}

async function initDatabase() {
  await query(`
    CREATE TABLE IF NOT EXISTS players (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      username TEXT NOT NULL,
      elo INTEGER NOT NULL DEFAULT 1000,
      wins INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0,
      streak INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (guild_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS matches (
      id BIGSERIAL PRIMARY KEY,
      guild_id TEXT NOT NULL,
      challenger_id TEXT NOT NULL,
      opponent_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      winner_id TEXT,
      loser_id TEXT,
      score TEXT,
      proof_url TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      reported_at TIMESTAMPTZ,
      confirmed_at TIMESTAMPTZ
    );

    CREATE INDEX IF NOT EXISTS matches_guild_idx ON matches(guild_id);
    CREATE INDEX IF NOT EXISTS matches_players_idx
      ON matches(guild_id, challenger_id, opponent_id);

    CREATE TABLE IF NOT EXISTS music_playlists (
      id BIGSERIAL PRIMARY KEY,
      guild_id TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(guild_id, owner_id, name)
    );

    CREATE TABLE IF NOT EXISTS music_playlist_tracks (
      id BIGSERIAL PRIMARY KEY,
      playlist_id BIGINT NOT NULL REFERENCES music_playlists(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      encoded TEXT NOT NULL,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      duration BIGINT NOT NULL DEFAULT 0,
      artwork_url TEXT,
      uri TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(playlist_id, position)
    );

    CREATE INDEX IF NOT EXISTS music_playlists_owner_idx
      ON music_playlists(guild_id, owner_id);

    CREATE INDEX IF NOT EXISTS music_playlist_tracks_playlist_idx
      ON music_playlist_tracks(playlist_id, position);
  `);
}

async function ensurePlayer(guildId, userId, username) {
  await query(`
    INSERT INTO players (guild_id, user_id, username)
    VALUES ($1, $2, $3)
    ON CONFLICT (guild_id, user_id)
    DO UPDATE SET username = EXCLUDED.username, updated_at = NOW()
  `, [guildId, userId, username]);

  const result = await query(
    `SELECT * FROM players WHERE guild_id = $1 AND user_id = $2`,
    [guildId, userId]
  );
  return result.rows[0];
}

async function getPlayer(guildId, userId) {
  const result = await query(
    `SELECT * FROM players WHERE guild_id = $1 AND user_id = $2`,
    [guildId, userId]
  );
  return result.rows[0] || null;
}

module.exports = {
  pool,
  query,
  initDatabase,
  ensurePlayer,
  getPlayer
};
