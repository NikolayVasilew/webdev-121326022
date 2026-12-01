process.env.SESSION_SECRET = 'eventhub-test-only-secret';
const {
  test,
  before,
  beforeEach,
  after,
} = require('node:test');

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), 'eventhub-google-test-')
);

const testEnv = {
  DATABASE_PATH: path.join(tempDir, 'test.db'),
  GOOGLE_CLIENT_ID: 'test-client-id',
  GOOGLE_CLIENT_SECRET: 'test-client-secret',
  GOOGLE_CALLBACK_URL:
    'http://localhost/auth/google/callback',
  SESSION_SECRET: 'oauth-integration-test-secret',
};

const oldEnv = {};

for (const [key, value] of Object.entries(testEnv)) {
  oldEnv[key] = process.env[key];
  process.env[key] = value;
}

const { OAuth2Client } = require(
  'google-auth-library'
);

const { openDatabase } = require(
  '../src/data/database'
);

const { migrateDatabase } = require(
  '../src/data/migrate'
);

const { seedDatabase } = require(
  '../src/data/seed'
);

const oauthRepository = require(
  '../src/data/oauthRepository'
);

const { app } = require('../src/server');

const originalFetch = globalThis.fetch;

const originalVerifyIdToken =
  OAuth2Client.prototype.verifyIdToken;

let server;
let baseUrl;

let googleProfile;
let providerCalls = 0;
let providerDelay = 0;

function makeProfile(nonce, overrides = {}) {
  return {
    sub: 'google-test-subject',
    email: 'student@example.com',
    email_verified: true,
    iss: 'https://accounts.google.com',
    aud: testEnv.GOOGLE_CLIENT_ID,
    exp: Math.floor(Date.now() / 1000) + 3600,
    nonce,
    ...overrides,
  };
}

function withDatabase(callback) {
  const db = openDatabase();

  try {
    return callback(db);
  } finally {
    db.close();
  }
}

function createBrowser() {
  let cookie = '';

  return {
    async request(url, options = {}) {
      const headers = {
        ...(options.headers || {}),
      };

      if (cookie) {
        headers.Cookie = cookie;
      }

      const response = await originalFetch(
        `${baseUrl}${url}`,
        {
          ...options,
          headers,
          redirect: 'manual',
        }
      );

      const setCookie =
        response.headers.get('set-cookie');

      if (setCookie) {
        cookie = setCookie.split(';')[0];
      }

      return response;
    },
  };
}

async function login(
  browser,
  email = 'student@example.com',
  password = 'password123'
) {
  const response = await browser.request(
    '/api/login',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        password,
      }),
    }
  );

  assert.equal(response.status, 200);

  const data = await response.json();

  return data.user;
}

async function currentUser(browser) {
  const response = await browser.request(
    '/api/me'
  );

  assert.equal(response.status, 200);

  const data = await response.json();

  return data.user;
}

async function startLink(browser) {
  const statusResponse = await browser.request(
    '/api/auth/google/status'
  );

  assert.equal(statusResponse.status, 200);

  const status = await statusResponse.json();

  assert.equal(status.canLink, true);
  assert.equal(status.configured, true);
  assert.ok(status.csrfToken);

  const response = await browser.request(
    '/auth/google/link',
    {
      method: 'POST',
      headers: {
        'X-CSRF-Token': status.csrfToken,
      },
    }
  );

  assert.equal(response.status, 200);

  const data = await response.json();

  const url = new URL(data.authorizationUrl);

  assert.equal(
    url.hostname,
    'accounts.google.com'
  );

  assert.equal(
    url.searchParams.get('code_challenge_method'),
    'S256'
  );

  assert.ok(url.searchParams.get('code_challenge'));

  return {
    state: url.searchParams.get('state'),
    nonce: url.searchParams.get('nonce'),
  };
}

async function startGoogleLogin(browser) {
  const response = await browser.request(
    '/auth/google'
  );

  assert.equal(response.status, 302);

  const url = new URL(
    response.headers.get('location')
  );

  return {
    state: url.searchParams.get('state'),
    nonce: url.searchParams.get('nonce'),
  };
}

function callback(browser, state) {
  const params = new URLSearchParams({
    code: 'fake-authorization-code',
    state,
  });

  return browser.request(
    `/auth/google/callback?${params}`
  );
}

function accountCount() {
  return withDatabase(db => {
    return db.prepare(`
      SELECT COUNT(*) AS count
      FROM oauth_accounts
    `).get().count;
  });
}

before(async () => {
  withDatabase(db => {
    migrateDatabase(db);
    seedDatabase(db);
  });

  // Fake Google token endpoint.
  globalThis.fetch = async (url, options) => {
    assert.equal(
      String(url),
      'https://oauth2.googleapis.com/token'
    );

    assert.equal(options.method, 'POST');

    assert.ok(
      options.body.get('code_verifier')
    );

    assert.ok(options.signal);

    providerCalls++;

    if (providerDelay > 0) {
      await new Promise(resolve => {
        setTimeout(resolve, providerDelay);
      });
    }

    return new Response(
      JSON.stringify({
        id_token: 'fake-google-id-token',
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );
  };

  // Fake the external cryptographic verification.
  // The application's profile validation remains real.
  OAuth2Client.prototype.verifyIdToken =
    async function (options) {
      assert.equal(
        options.idToken,
        'fake-google-id-token'
      );

      assert.equal(
        options.audience,
        testEnv.GOOGLE_CLIENT_ID
      );

      return {
        getPayload: () => googleProfile,
      };
    };

  await new Promise(resolve => {
    server = app.listen(
      0,
      '127.0.0.1',
      resolve
    );
  });

  baseUrl =
    `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => {
  withDatabase(db => {
    db.prepare(
      'DELETE FROM oauth_accounts'
    ).run();
  });

  googleProfile = null;
  providerCalls = 0;
  providerDelay = 0;
});

after(async () => {
  globalThis.fetch = originalFetch;

  OAuth2Client.prototype.verifyIdToken =
    originalVerifyIdToken;

  if (server) {
    await new Promise(resolve => {
      server.close(resolve);
    });
  }

  for (const [key, value] of Object.entries(oldEnv)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  fs.rmSync(tempDir, {
    recursive: true,
    force: true,
  });
});

// 1. AC-12: Preserve the internal user ID.

test(
  'AC-12 Linking verified Google identity preserves internal user ID',
  async () => {
    const browser = createBrowser();

    const localUser = await login(browser);

    const flow = await startLink(browser);

    googleProfile = makeProfile(flow.nonce);

    const response = await callback(
      browser,
      flow.state
    );

    assert.equal(response.status, 302);

    assert.equal(
      response.headers.get('location'),
      '/events?google=linked'
    );

    const linkedUser = await currentUser(browser);

    assert.equal(
      linkedUser.id,
      localUser.id
    );

    assert.equal(
      linkedUser.role,
      localUser.role
    );

    const account = oauthRepository.findByUserId(
      localUser.id,
      'google'
    );

    assert.equal(account.user_id, localUser.id);

    assert.equal(
      account.provider_subject,
      googleProfile.sub
    );

    assert.equal(accountCount(), 1);
  }
);

// 2. Google login uses the existing local account.

test(
  'AC-12 Google login returns the previously linked user ID',
  async () => {
    const localBrowser = createBrowser();

    const localUser = await login(localBrowser);

    const linkFlow = await startLink(localBrowser);

    googleProfile = makeProfile(linkFlow.nonce);

    const linked = await callback(
      localBrowser,
      linkFlow.state
    );

    assert.equal(linked.status, 302);

    const googleBrowser = createBrowser();

    const loginFlow = await startGoogleLogin(
      googleBrowser
    );

    googleProfile = makeProfile(loginFlow.nonce);

    const response = await callback(
      googleBrowser,
      loginFlow.state
    );

    assert.equal(response.status, 302);

    const user = await currentUser(googleBrowser);

    assert.equal(user.id, localUser.id);
    assert.equal(user.role, localUser.role);
    assert.equal(accountCount(), 1);
  }
);

// 3. Invalid state.

test('OAuth rejects invalid state', async () => {
  const browser = createBrowser();

  await login(browser);

  const flow = await startLink(browser);

  googleProfile = makeProfile(flow.nonce);

  const response = await callback(
    browser,
    'invalid-state'
  );

  assert.equal(response.status, 400);
  assert.equal(providerCalls, 0);
  assert.equal(accountCount(), 0);
});

// 4. Invalid nonce.

test('OAuth rejects invalid nonce', async () => {
  const browser = createBrowser();

  await login(browser);

  const flow = await startLink(browser);

  googleProfile = makeProfile('invalid-nonce');

  const response = await callback(
    browser,
    flow.state
  );

  assert.equal(response.status, 400);
  assert.equal(providerCalls, 1);
  assert.equal(accountCount(), 0);
});

// 5. Unverified email.

test(
  'OAuth rejects an unverified Google email',
  async () => {
    const browser = createBrowser();

    await login(browser);

    const flow = await startLink(browser);

    googleProfile = makeProfile(
      flow.nonce,
      {
        email_verified: false,
      }
    );

    const response = await callback(
      browser,
      flow.state
    );

    assert.equal(response.status, 400);
    assert.equal(accountCount(), 0);
  }
);

// 6. Authentication required.

test(
  'Google account linking requires local authentication',
  async () => {
    const browser = createBrowser();

    const response = await browser.request(
      '/auth/google/link',
      {
        method: 'POST',
      }
    );

    assert.equal(response.status, 401);
    assert.equal(accountCount(), 0);
  }
);

// 7. CSRF protection.

test(
  'Google account linking rejects an invalid CSRF token',
  async () => {
    const browser = createBrowser();

    await login(browser);

    const response = await browser.request(
      '/auth/google/link',
      {
        method: 'POST',
        headers: {
          'X-CSRF-Token': 'invalid-token',
        },
      }
    );

    assert.equal(response.status, 403);
    assert.equal(accountCount(), 0);
  }
);

// 8. Callback replay protection.

test(
  'OAuth callback cannot be reused',
  async () => {
    const browser = createBrowser();

    await login(browser);

    const flow = await startLink(browser);

    googleProfile = makeProfile(flow.nonce);

    const first = await callback(
      browser,
      flow.state
    );

    assert.equal(first.status, 302);

    const second = await callback(
      browser,
      flow.state
    );

    assert.equal(second.status, 400);
    assert.equal(providerCalls, 1);
    assert.equal(accountCount(), 1);
  }
);

// 9. Google identity belongs to another user.

test(
  'OAuth refuses Google identity linked to another local user',
  async () => {
    const memberBrowser = createBrowser();

    const member = await login(memberBrowser);

    const memberFlow = await startLink(
      memberBrowser
    );

    googleProfile = makeProfile(memberFlow.nonce);

    const first = await callback(
      memberBrowser,
      memberFlow.state
    );

    assert.equal(first.status, 302);

    const adminBrowser = createBrowser();

    const admin = await login(
      adminBrowser,
      'admin@example.com',
      'admin123'
    );

    const adminFlow = await startLink(
      adminBrowser
    );

    googleProfile = makeProfile(adminFlow.nonce);

    const second = await callback(
      adminBrowser,
      adminFlow.state
    );

    assert.equal(second.status, 409);

    assert.equal(accountCount(), 1);

    const account = oauthRepository.findByUserId(
      member.id,
      'google'
    );

    assert.equal(account.user_id, member.id);

    assert.equal(
      oauthRepository.findByUserId(
        admin.id,
        'google'
      ),
      undefined
    );
  }
);

// 10. No automatic account merging by email.

test(
  'Google login refuses an unlinked identity even when email matches',
  async () => {
    const browser = createBrowser();

    const flow = await startGoogleLogin(browser);

    googleProfile = makeProfile(flow.nonce);

    const response = await callback(
      browser,
      flow.state
    );

    assert.equal(response.status, 403);
    assert.equal(accountCount(), 0);

    const me = await browser.request('/api/me');

    assert.equal(me.status, 401);
  }
);

// 11. Concurrent callback protection.

test(
  'Concurrent OAuth callbacks are processed only once',
  async () => {
    const browser = createBrowser();

    await login(browser);

    const flow = await startLink(browser);

    googleProfile = makeProfile(flow.nonce);

    providerDelay = 150;

    const responses = await Promise.all([
      callback(browser, flow.state),
      callback(browser, flow.state),
    ]);

    const statuses = responses
      .map(response => response.status)
      .sort((a, b) => a - b);

    assert.deepEqual(statuses, [302, 400]);

    assert.equal(providerCalls, 1);
    assert.equal(accountCount(), 1);
  }
);

// 12. Missing configuration.

test(
  'Google login returns 503 when configuration is missing',
  async () => {
    const browser = createBrowser();

    const oldSecret =
      process.env.GOOGLE_CLIENT_SECRET;

    delete process.env.GOOGLE_CLIENT_SECRET;

    try {
      const response = await browser.request(
        '/auth/google'
      );

      assert.equal(response.status, 503);
      assert.equal(providerCalls, 0);
    } finally {
      process.env.GOOGLE_CLIENT_SECRET = oldSecret;
    }
  }
);