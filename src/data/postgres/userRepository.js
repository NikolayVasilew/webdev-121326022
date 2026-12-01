const { query } = require('./database');

async function findUserByEmail(email) {
  const result = await query(
    `SELECT id, name, email, password_hash, role
     FROM users
     WHERE email = $1`,
    [email]
  );

  return result.rows[0];
}

async function findUserById(id) {
  const result = await query(
    `SELECT id, name, email, role
     FROM users
     WHERE id = $1`,
    [id]
  );

  return result.rows[0];
}

module.exports = {
  findUserByEmail,
  findUserById,
};
