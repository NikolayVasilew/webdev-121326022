
const express = require('express');

const {
  query,
} = require('../data/postgres/database');

const router = express.Router();

router.get('/health', async (req, res) => {
  res.set('Cache-Control', 'no-store');

  try {
    await query('SELECT 1');

    if (!req.app.locals.databaseReady) {
      return res.status(503).json({
        status: 'error',
        db: 'down',
      });
    }

    return res.status(200).json({
      status: 'ok',
      db: 'ok',
    });
  } catch (error) {
    console.error(
      'Health check failed:',
      error.code || error.name
    );

    return res.status(503).json({
      status: 'error',
      db: 'down',
    });
  }
});

module.exports = router;
