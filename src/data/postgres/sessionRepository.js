const crypto = require('node:crypto');
const { query } = require('./database');

function hashSessionId(sid) {
  return crypto
    .createHash('sha256')
    .update(sid)
    .digest('hex');
}

async function findSession(sid) {
  const result = await query(
    `SELECT sess
     FROM sessions
     WHERE sid = $1
       AND revoked = FALSE
       AND expire > CURRENT_TIMESTAMP`,
    [hashSessionId(sid)]
  );

  return result.rows[0]?.sess ?? null;
}

async function saveSession(sid, session, expire) {
  await query(
    `INSERT INTO sessions (sid, sess, expire)
     VALUES ($1, $2::jsonb, $3)
     ON CONFLICT (sid)
     DO UPDATE SET
       sess = EXCLUDED.sess,
       expire = EXCLUDED.expire
     WHERE sessions.revoked = FALSE
       AND sessions.expire > CURRENT_TIMESTAMP`,
    [
      hashSessionId(sid),
      JSON.stringify(session),
      expire
    ]
  );
}

async function deleteSession(sid) {
  await query(
    `INSERT INTO sessions (
       sid, sess, expire, revoked
     )
     VALUES (
       $1,
       '{}'::jsonb,
       CURRENT_TIMESTAMP + INTERVAL '48 hours',
       TRUE
     )
     ON CONFLICT (sid)
     DO UPDATE SET
       sess = '{}'::jsonb,
       revoked = TRUE,
       expire = GREATEST(
         sessions.expire,
         CURRENT_TIMESTAMP + INTERVAL '48 hours'
       )`,
    [hashSessionId(sid)]
  );
}

async function touchSession(sid, expire) {
  await query(
    `UPDATE sessions
     SET expire = $2
     WHERE sid = $1
       AND revoked = FALSE
       AND expire > CURRENT_TIMESTAMP`,
    [hashSessionId(sid), expire]
  );
}

async function deleteExpiredSessions() {
  const result = await query(
    `DELETE FROM sessions
     WHERE expire <= CURRENT_TIMESTAMP`
  );

  return result.rowCount;
}

module.exports = {
  findSession,
  saveSession,
  deleteSession,
  touchSession,
  deleteExpiredSessions
};
