require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');
const authRoutes = require('./routes/auth');
const eventRoutes = require('./routes/events');
const organizerRoutes = require('./routes/organizer');
const { migrateDatabase } = require('./data/migrate');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'eventhub-super-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, httpOnly: true, maxAge: 24 * 60 * 60 * 1000 },
  })
);

app.use(
  '/css',
  express.static(
    path.join(__dirname, '..', 'public', 'css')
  )
);

app.use(authRoutes);
app.use(eventRoutes);
app.use(organizerRoutes);

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'login.html'));
});

app.get('/', (req, res) => {
  if (req.session && req.session.user) {
    return res.redirect('/events');
  }
  return res.redirect('/login');
});

if (require.main === module) {
  migrateDatabase();

  app.listen(PORT, HOST, () => {
    console.log(
      `Server running at http://${HOST}:${PORT}`
    );
  });
}

module.exports = { app };
