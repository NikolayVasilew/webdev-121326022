const express = require('express');
const crypto = require('node:crypto');

const googleOAuthService = require(
  '../services/postgres/googleOAuthService'
);

const oauthRepository = require(
  '../data/postgres/oauthRepository'
);

const { requireAuth } = require(
  '../middleware/auth'
);

const router = express.Router();

const OAUTH_STATE_TTL = 5 * 60 * 1000;

const consumedOAuthStates = new Map();

// Prevent repeated and concurrent OAuth callback processing.
function consumeOAuthState(flow) {
  const now = Date.now();

  for (const [state, expiresAt] of consumedOAuthStates) {
    if (expiresAt <= now) {
      consumedOAuthStates.delete(state);
    }
  }

  if (consumedOAuthStates.has(flow.state)) {
    const error = new Error(
      'OAuth request has already been used'
    );

    error.code = 'OAUTH_STATE_ALREADY_USED';

    throw error;
  }

  consumedOAuthStates.set(
    flow.state,
    flow.createdAt + OAUTH_STATE_TTL
  );
}

// Save the current session.
function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save(error => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}

// Regenerate the session to prevent session fixation.
function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate(error => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}

// Compare CSRF tokens securely.
function validCsrfToken(expected, received) {
  if (
    typeof expected !== 'string' ||
    typeof received !== 'string'
  ) {
    return false;
  }

  const a = Buffer.from(expected);
  const b = Buffer.from(received);

  return (
    a.length === b.length &&
    crypto.timingSafeEqual(a, b)
  );
}

// Convert OAuth errors into HTTP responses.
function handleOAuthError(res, error) {

  if (error.code === 'OAUTH_EMAIL_MISMATCH') {
    return res.status(403).json({
      code: error.code,
      error: 'Google email must match your local account email',
    });
  }

  if (error.code === 'GOOGLE_EMAIL_NOT_VERIFIED') {
    return res.status(403).json({
      code: error.code,
      error: 'Google email must be verified',
    });
  }

  if (error.code === 'OAUTH_NOT_CONFIGURED') {
    return res.status(503).json({
      code: 'OAUTH_NOT_CONFIGURED',
      error: 'Google authentication is not configured',
    });
  }

  if (
    error.code === 'OAUTH_ACCOUNT_ALREADY_LINKED' ||
    error.code === 'OAUTH_PROVIDER_ALREADY_LINKED'
  ) {
    return res.status(409).json({
      code: error.code,
      error: 'Google account is already linked',
    });
  }

  if (error.code === 'AUTHENTICATION_REQUIRED') {
    return res.status(401).json({
      error: 'Local authentication required',
    });
  }

  if (error.code === 'GOOGLE_ACCOUNT_NOT_LINKED') {
    return res.status(403).json({
      code: error.code,
      error: 'Sign in locally and link Google first',
    });
  }

  if (error.code === 'OAUTH_STATE_ALREADY_USED') {
    return res.status(400).json({
      code: error.code,
      error: 'OAuth request has already been used',
    });
  }

  return res.status(400).json({
    error: 'Google authentication failed',
  });
}

// Start Google login.
router.get('/auth/google', async (req, res) => {
  res.set('Cache-Control', 'no-store');

  try {
    if (req.session.user) {
      return res.redirect('/events');
    }

    const { authorizationUrl, flow } =
      googleOAuthService.createAuthorizationRequest({
        mode: 'login',
      });

    req.session.googleOAuthFlow = flow;

    await saveSession(req);

    return res.redirect(authorizationUrl);
  } catch (error) {
    return handleOAuthError(res, error);
  }
});

// Check whether the current user has linked Google.
router.get(
  '/api/auth/google/status',
  requireAuth,
  async (req, res) => {
    res.set('Cache-Control', 'no-store');

    try {
      const account = await oauthRepository.findByUserId(
        req.session.user.id,
        'google'
      );

      if (!req.session.googleCsrfToken) {
        req.session.googleCsrfToken = crypto
          .randomBytes(32)
          .toString('base64url');

        await saveSession(req);
      }

      return res.json({
        linked: Boolean(account),

        email: account?.provider_email || null,

        canLink:
          req.session.authMethod === 'local',

        configured: Boolean(
          process.env.GOOGLE_CLIENT_ID &&
          process.env.GOOGLE_CLIENT_SECRET &&
          process.env.GOOGLE_CALLBACK_URL
        ),

        csrfToken: req.session.googleCsrfToken,
      });
    } catch (error) {
      return res.status(500).json({
        error: 'Could not load Google account status',
      });
    }
  }
);

// Link Google to an existing local account.
router.post('/auth/google/link', async (req, res) => {
  res.set('Cache-Control', 'no-store');

  try {
    if (
      !req.session.user ||
      req.session.authMethod !== 'local'
    ) {
      return res.status(401).json({
        error: 'Sign in locally before linking Google',
      });
    }

    if (
      !validCsrfToken(
        req.session.googleCsrfToken,
        req.get('X-CSRF-Token')
      )
    ) {
      return res.status(403).json({
        error: 'Invalid CSRF token',
      });
    }

    const { authorizationUrl, flow } =
      googleOAuthService.createAuthorizationRequest({
        mode: 'link',
        userId: req.session.user.id,
      });

    req.session.googleOAuthFlow = flow;

    await saveSession(req);

    return res.json({
      authorizationUrl,
    });
  } catch (error) {
    return handleOAuthError(res, error);
  }
});

// Handle Google OAuth callback.
router.get(
  '/auth/google/callback',
  async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.set('Referrer-Policy', 'no-referrer');

    try {
      const flow = req.session.googleOAuthFlow;

      // Reject missing OAuth requests.
      if (!flow) {
        return res.status(400).json({
          error: 'Missing or expired OAuth request',
        });
      }

      // Validate state, expiration and user identity.
      googleOAuthService.validateFlow(
        flow,
        req.query.state,
        req.session.user?.id || null
      );

      // Synchronous single-use protection.
      consumeOAuthState(flow);

      // Remove the OAuth flow from the session.
      delete req.session.googleOAuthFlow;

      await saveSession(req);

      // Handle cancelled Google authentication.
      if (req.query.error) {
        return res.status(400).json({
          error: 'Google authentication was cancelled',
        });
      }

      // Account linking requires local authentication.
      if (
        flow.mode === 'link' &&
        req.session.authMethod !== 'local'
      ) {
        return res.status(401).json({
          error: 'Local authentication required',
        });
      }

      // Prevent replacing an existing authenticated session.
      if (
        flow.mode === 'login' &&
        req.session.user
      ) {
        return res.status(409).json({
          error: 'An authenticated session already exists',
        });
      }

      // Exchange the authorization code and verify identity.
      const user =
        await googleOAuthService.completeAuthentication({
          code: req.query.code,
          state: req.query.state,
          flow,
          currentUserId:
            req.session.user?.id || null,
        });

      // Regenerate the session after authentication.
      await regenerateSession(req);

      req.session.user = user;

      req.session.authMethod =
        flow.mode === 'link'
          ? 'local'
          : 'google';

      await saveSession(req);

      return res.redirect(
        flow.mode === 'link'
          ? '/events?google=linked'
          : '/events'
      );
    } catch (error) {
      return handleOAuthError(res, error);
    }
  }
);

module.exports = router;