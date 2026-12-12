const crypto = require('node:crypto');
const { OAuth2Client } = require('google-auth-library');
const oauthRepository = require('../../data/postgres/oauthRepository');

const AUTHORIZATION_URL =
  'https://accounts.google.com/o/oauth2/v2/auth';

const TOKEN_URL =
  'https://oauth2.googleapis.com/token';

const FLOW_TTL = 5 * 60 * 1000;

function oauthError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function getConfig() {
  const config = {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: process.env.GOOGLE_CALLBACK_URL,
  };

  if (
    !config.clientId ||
    !config.clientSecret ||
    !config.redirectUri
  ) {
    throw oauthError(
      'OAUTH_NOT_CONFIGURED',
      'Google authentication is not configured'
    );
  }

  return config;
}

function randomToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function createCodeChallenge(verifier) {
  return crypto
    .createHash('sha256')
    .update(verifier)
    .digest('base64url');
}

function secureEqual(first, second) {
  if (
    typeof first !== 'string' ||
    typeof second !== 'string'
  ) {
    return false;
  }

  const a = Buffer.from(first);
  const b = Buffer.from(second);

  return (
    a.length === b.length &&
    crypto.timingSafeEqual(a, b)
  );
}

function createAuthorizationRequest({
  mode = 'login',
  userId = null,
} = {}) {
  const config = getConfig();

  if (!['login', 'link'].includes(mode)) {
    throw oauthError(
      'INVALID_OAUTH_MODE',
      'Invalid OAuth mode'
    );
  }

  if (
    mode === 'link' &&
    (!Number.isSafeInteger(userId) || userId <= 0)
  ) {
    throw oauthError(
      'AUTHENTICATION_REQUIRED',
      'Sign in before linking a Google account'
    );
  }

  const state = randomToken();
  const nonce = randomToken();
  const codeVerifier = randomToken();

  const url = new URL(AUTHORIZATION_URL);

  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: createCodeChallenge(codeVerifier),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();

  return {
    authorizationUrl: url.toString(),
    flow: {
      state,
      nonce,
      codeVerifier,
      mode,
      userId,
      createdAt: Date.now(),
    },
  };
}

function validateFlow(flow, state, currentUserId = null) {
  if (
    !flow ||
    !Number.isFinite(flow.createdAt) ||
    flow.createdAt > Date.now() ||
    Date.now() - flow.createdAt > FLOW_TTL
  ) {
    throw oauthError(
      'OAUTH_FLOW_EXPIRED',
      'Google authentication request expired'
    );
  }

  if (!secureEqual(flow.state, state)) {
    throw oauthError(
      'INVALID_OAUTH_STATE',
      'Invalid OAuth state'
    );
  }

  if (!['login', 'link'].includes(flow.mode)) {
    throw oauthError(
      'INVALID_OAUTH_MODE',
      'Invalid OAuth mode'
    );
  }

  if (
    flow.mode === 'link' &&
    (
      !Number.isSafeInteger(currentUserId) ||
      currentUserId <= 0 ||
      flow.userId !== currentUserId
    )
  ) {
    throw oauthError(
      'AUTHENTICATION_REQUIRED',
      'Local account authentication is required'
    );
  }
}

async function exchangeCode(
  code,
  codeVerifier,
  fetchClient = globalThis.fetch
) {
  const config = getConfig();

  if (typeof code !== 'string' || !code.trim()) {
    throw oauthError(
      'INVALID_AUTHORIZATION_CODE',
      'Missing authorization code'
    );
  }

  const response = await fetchClient(TOKEN_URL, {
    method: 'POST',

    headers: {
      'Content-Type':
        'application/x-www-form-urlencoded',
    },

    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: 'authorization_code',
      code_verifier: codeVerifier,
    }),

    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw oauthError(
      'OAUTH_TOKEN_EXCHANGE_FAILED',
      'Google authentication failed'
    );
  }

  const tokens = await response.json();

  if (
    typeof tokens.id_token !== 'string' ||
    !tokens.id_token
  ) {
    throw oauthError(
      'MISSING_ID_TOKEN',
      'Google did not return an ID token'
    );
  }

  return tokens.id_token;
}

function validateProfile(profile, expectedNonce) {
  const config = getConfig();

  if (
    !profile ||
    typeof profile.sub !== 'string' ||
    !profile.sub.trim() ||
    typeof profile.email !== 'string' ||
    !profile.email.trim()
  ) {
    throw oauthError(
      'INVALID_GOOGLE_PROFILE',
      'Invalid Google identity'
    );
  }

  if (
    profile.iss !== 'accounts.google.com' &&
    profile.iss !== 'https://accounts.google.com'
  ) {
    throw oauthError(
      'INVALID_GOOGLE_ISSUER',
      'Invalid Google token issuer'
    );
  }

  if (profile.aud !== config.clientId) {
    throw oauthError(
      'INVALID_GOOGLE_AUDIENCE',
      'Invalid Google token audience'
    );
  }

  if (
    !Number.isFinite(profile.exp) ||
    profile.exp <= Math.floor(Date.now() / 1000)
  ) {
    throw oauthError(
      'EXPIRED_GOOGLE_TOKEN',
      'Google identity token has expired'
    );
  }

  if (profile.email_verified !== true) {
    throw oauthError(
      'GOOGLE_EMAIL_NOT_VERIFIED',
      'Google email must be verified'
    );
  }

  if (!secureEqual(profile.nonce, expectedNonce)) {
    throw oauthError(
      'INVALID_OAUTH_NONCE',
      'Invalid Google authentication nonce'
    );
  }

  return {
    sub: profile.sub,
    email: profile.email,
    email_verified: true,
  };
}

async function verifyGoogleIdentity(
  idToken,
  expectedNonce,
  googleClient = null
) {
  const config = getConfig();

  const client =
    googleClient || new OAuth2Client(config.clientId);

  const ticket = await client.verifyIdToken({
    idToken,
    audience: config.clientId,
  });

  return validateProfile(
    ticket.getPayload(),
    expectedNonce
  );
}

async function completeAuthentication({
  code,
  state,
  flow,
  currentUserId = null,
  fetchClient = globalThis.fetch,
  googleClient = null,
}) {
  validateFlow(flow, state, currentUserId);

  const idToken = await exchangeCode(
    code,
    flow.codeVerifier,
    fetchClient
  );

  const profile = await verifyGoogleIdentity(
    idToken,
    flow.nonce,
    googleClient
  );

  if (flow.mode === 'link') {
    return oauthRepository.linkAccount(
      currentUserId,
      profile
    );
  }

  const user = await oauthRepository.findByProviderSubject(
    'google',
    profile.sub
  );

  if (!user) {
    throw oauthError(
      'GOOGLE_ACCOUNT_NOT_LINKED',
      'Sign in locally and link your Google account first'
    );
  }

  if (
    typeof user.email !== 'string' ||
    user.email.trim().toLowerCase() !==
      profile.email.trim().toLowerCase()
  ) {
    throw oauthError(
      'OAUTH_EMAIL_MISMATCH',
      'Google email must match your local account email'
    );
  }

  return user;
}

module.exports = {
  createAuthorizationRequest,
  createCodeChallenge,
  validateFlow,
  exchangeCode,
  validateProfile,
  verifyGoogleIdentity,
  completeAuthentication,
};