const path = require('node:path');
const express = require('express');

const clubService = require(
  '../services/postgres/clubService'
);

const { requireAuth } = require(
  '../middleware/auth'
);

const router = express.Router();

router.get(
  '/api/clubs',
  requireAuth,
  async (req, res) => {
    res.set('Cache-Control', 'no-store');

    try {
      const clubs = await clubService.listClubs();

      return res.status(200).json({
        clubs,
      });
    } catch (error) {
      console.error('Club listing failed');

      return res.status(500).json({
        error: 'Could not load clubs',
      });
    }
  }
);

router.get('/clubs', requireAuth, (req, res) => {
  return res.sendFile(
    path.join(
      __dirname,
      '..',
      '..',
      'public',
      'clubs.html'
    )
  );
});

module.exports = router;