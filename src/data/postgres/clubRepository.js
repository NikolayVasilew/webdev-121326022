const { query } = require('./database');

async function findActiveClubs() {
  const result = await query(`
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
  `);

  return result.rows;
}

module.exports = {
  findActiveClubs,
};
