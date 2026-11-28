const express = require('express');
const path = require('path');
const eventService = require('../services/eventService');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

router.get('/api/events', requireAuth, (req, res) => {
  try {
    const events = eventService.listUpcomingEvents();
    return res.json({ events });
  } catch (err) {
    console.error('Error fetching events:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/events', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, '..', '..', 'public', 'events.html'));
});

module.exports = router;
