const { openDatabase } = require('./database');

function findActiveClubs() {
  const db = openDatabase();

  try {
    return db.prepare(`
      SELECT
        id,
        name,
        description,
        category,
        active,
        created_at
      FROM clubs
      WHERE active = 1
      ORDER BY name ASC, id ASC
    `).all();
  } finally {
    db.close();
  }
}

module.exports = {
  findActiveClubs,
};