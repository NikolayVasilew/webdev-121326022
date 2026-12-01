const express = require('express');
const path = require('node:path');

const { requireAuth } = require(
  '../middleware/auth'
);

const recommendationService = require(
  '../services/postgres/recommendationService'
);

const router = express.Router();

router.get(
  '/api/recommendations',
  requireAuth,
  async (req, res) => {
    res.set('Cache-Control', 'no-store');

    try {
      const result =
        await recommendationService
          .getRecommendations(
            req.session.user.id
          );

      return res.status(200).json(result);
    } catch (error) {
      console.error(
        'Recommendation service failed'
      );

      return res.status(500).json({
        error: 'Could not load recommendations',
      });
    }
  }
);

router.get(
  '/recommendations',
  requireAuth,
  (req, res) => {
    return res.sendFile(
      path.join(
        __dirname,
        '..',
        '..',
        'public',
        'recommendations.html'
      )
    );
  }
);

module.exports = router;