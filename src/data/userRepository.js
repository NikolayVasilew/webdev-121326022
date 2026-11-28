const { openDatabase } = require('./database');

function findUserByEmail(email) {
  const db = openDatabase();
  try {
    const stmt = db.prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ?');
    return stmt.get(email);
  } finally {
    db.close();
  }
}

function findUserById(id) {
  const db = openDatabase();
  try {
    const stmt = db.prepare('SELECT id, name, email, role FROM users WHERE id = ?');
    return stmt.get(id);
  } finally {
    db.close();
  }
}

module.exports = {
  findUserByEmail,
  findUserById,
};
