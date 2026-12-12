
require('dotenv').config({ quiet: true });

const { enforceConfig } = require('./config');

if (require.main === module) {
  enforceConfig();
}

const express = require('express');
const session = require('express-session');
const PostgresSessionStore = require('./session/sessionStore');
const path = require('node:path');

const authRoutes = require('./routes/auth.postgres');
const eventRoutes = require('./routes/events.postgres');
const organizerRoutes = require('./routes/organizer.postgres');
const googleOAuthRoutes = require('./routes/googleOAuth.postgres');
const recommendationRoutes = require('./routes/recommendations.postgres');
const clubRoutes = require('./routes/clubs.postgres');
const healthRoutes = require('./routes/health');

const {
  notFound,
  errorHandler,
} = require('./middleware/errors');

const {
  migrateDatabase,
} = require('./data/postgres/migrate');

const {
  deleteExpiredSessions,
} = require('./data/postgres/sessionRepository');

const app = express();

let sessionCleanupTimer;

async function cleanupExpiredSessions() {
  try {
    await deleteExpiredSessions();
  } catch (error) {
    console.error(
      'Session cleanup failed:',
      error.code || error.name
    );
  }
}

function startSessionCleanup() {
  if (sessionCleanupTimer) {
    return;
  }

  void cleanupExpiredSessions();

  sessionCleanupTimer = setInterval(
    cleanupExpiredSessions,
    60 * 60 * 1000
  );

  sessionCleanupTimer.unref();
}


const isProduction =
  process.env.NODE_ENV === 'production';

const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

app.locals.databaseReady = false;

app.disable('x-powered-by');

if (isProduction) {
  app.set('trust proxy', 1);
}

app.use(healthRoutes);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: process.env.SESSION_SECRET,
    store: new PostgresSessionStore(),
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: isProduction,
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000,
    },
  })
);

app.use(
  '/css',
  express.static(
    path.join(__dirname, '..', 'public', 'css')
  )
);

app.get('/login', (req, res) => {
  res.sendFile(
    path.join(__dirname, '..', 'public', 'login.html')
  );
});

app.get('/', (req, res) => {
  if (req.session && req.session.user) {
    return res.redirect('/events');
  }

  return res.redirect('/login');
});

// Prevent business requests before migration succeeds.
app.use((req, res, next) => {
  if (!req.app.locals.databaseReady) {
    return res.status(503).json({
      error: 'Service temporarily unavailable',
    });
  }

  return next();
});

app.use(authRoutes);
app.use(eventRoutes);
app.use(organizerRoutes);
app.use(googleOAuthRoutes);
app.use(recommendationRoutes);
app.use(clubRoutes);

app.use(notFound);
app.use(errorHandler);

async function initializeDatabase() {
  try {
    await migrateDatabase();

    app.locals.databaseReady = true;

    startSessionCleanup();

    console.log('Database is ready.');
  } catch (error) {
    app.locals.databaseReady = false;

    console.error(
      'Database initialization failed:',
      error.code || error.name
    );

    console.log(
      'Retrying database initialization in 10 seconds.'
    );

    setTimeout(initializeDatabase, 10000);
  }
}

async function start() {
  if (!process.env.DATABASE_URL?.trim()) {
  console.error(
    'missing DATABASE_URL: see .env.example'
  );

  process.exit(1);
}

  app.listen(PORT, HOST, () => {
    console.log(
      'PostgreSQL server running at http://' +
      HOST + ':' + PORT
    );

    void initializeDatabase();
  });
}

if (require.main === module) {
  start().catch(error => {
    console.error(
      'Startup failed:',
      error.code || error.name || 'Unknown error'
    );

    process.exit(1);
  });
}

module.exports = { app };
