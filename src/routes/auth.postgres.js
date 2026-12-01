const express = require('express');
const authService = require('../services/postgres/authService');

const router = express.Router();

router.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await authService.authenticateUser(
      email,
      password
    );

    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password',
      });
    }

    req.session.regenerate(error => {
      if (error) {
        return res.status(500).json({
          error: 'Could not create session',
        });
      }

      req.session.user = user;
      req.session.authMethod = 'local';

      req.session.save(saveError => {
        if (saveError) {
          return res.status(500).json({
            error: 'Could not save session',
          });
        }

        return res.json({
          success: true,
          user,
        });
      });
    });
  } catch (error) {
    return res.status(500).json({
      error: 'Internal server error',
    });
  }
});

router.post('/api/logout', (req, res) => {
  req.session.destroy(error => {
    if (error) {
      return res.status(500).json({
        error: 'Could not log out',
      });
    }

    res.clearCookie('connect.sid');

    return res.json({
      success: true,
    });
  });
});

router.get('/api/me', (req, res) => {
  if (req.session && req.session.user) {
    return res.json({
      user: req.session.user,
    });
  }

  return res.status(401).json({
    error: 'Unauthorized',
  });
});

module.exports = router;