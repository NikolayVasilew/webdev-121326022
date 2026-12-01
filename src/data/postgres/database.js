require('dotenv').config({ quiet: true });

const { Pool } = require('pg');

let pool;

function getPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString || !connectionString.trim()) {
      throw new Error(
        'missing DATABASE_URL: see .env.example'
      );
    }

    pool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });

    pool.on('error', (error) => {
      console.error(
        'PostgreSQL pool error:',
        error.code || error.name
      );
    });
  }

  return pool;
}

async function query(sql, params = []) {
  return getPool().query(sql, params);
}

async function withTransaction(callback) {
  const client = await getPool().connect();

  try {
    await client.query('BEGIN');

    const result = await callback(client);

    await client.query('COMMIT');

    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}

module.exports = {
  getPool,
  query,
  withTransaction,
  closePool,
};
