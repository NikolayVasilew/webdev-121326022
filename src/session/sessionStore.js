const session = require('express-session');

const sessionRepository = require(
  '../data/postgres/sessionRepository'
);

const DEFAULT_TTL = 24 * 60 * 60 * 1000;

function getExpiration(sessionData) {
  const expires = sessionData.cookie?.expires;

  if (expires) {
    const date = new Date(expires);

    if (Number.isFinite(date.getTime())) {
      return date;
    }
  }

  return new Date(Date.now() + DEFAULT_TTL);
}

class PostgresSessionStore extends session.Store {
  get(sid, callback) {
    sessionRepository.findSession(sid).then(
      (data) => callback(null, data),
      (error) => callback(error)
    );
  }

  set(sid, sessionData, callback = () => {}) {
    sessionRepository.saveSession(
      sid,
      sessionData,
      getExpiration(sessionData)
    ).then(
      () => callback(null),
      (error) => callback(error)
    );
  }

  destroy(sid, callback = () => {}) {
    sessionRepository.deleteSession(sid).then(
      () => callback(null),
      (error) => callback(error)
    );
  }

  touch(sid, sessionData, callback = () => {}) {
    sessionRepository.touchSession(
      sid,
      getExpiration(sessionData)
    ).then(
      () => callback(null),
      (error) => callback(error)
    );
  }
}

module.exports = PostgresSessionStore;
