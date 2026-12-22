-- Least Steel scoreboard schema (Cloudflare D1 / SQLite)
CREATE TABLE IF NOT EXISTS players (
  player TEXT PRIMARY KEY,      -- sha256 of the secret key kept in the player's browser
  name   TEXT NOT NULL,
  at     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS scores (
  level  TEXT    NOT NULL,      -- level id from src/core.js
  v      INTEGER NOT NULL,      -- level version; bump it when a level changes
  player TEXT    NOT NULL REFERENCES players(player),
  cost   INTEGER NOT NULL,      -- recomputed by the Worker, never taken from the client
  design TEXT    NOT NULL,      -- JSON {sup:[...], sec:[...]}
  at     INTEGER NOT NULL,      -- ms since epoch of the player's best
  PRIMARY KEY (level, v, player)
);
CREATE INDEX IF NOT EXISTS scores_rank ON scores(level, v, cost, at);

CREATE TABLE IF NOT EXISTS hits (
  ip     TEXT    NOT NULL,      -- salted hash, never the raw address
  minute INTEGER NOT NULL,
  n      INTEGER NOT NULL,
  PRIMARY KEY (ip, minute)
);
