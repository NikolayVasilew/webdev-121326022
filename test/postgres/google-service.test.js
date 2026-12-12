
const { test } = require('node:test');
const assert = require('node:assert/strict');

process.env.GOOGLE_CLIENT_ID = 'test-client';
process.env.GOOGLE_CLIENT_SECRET = 'test-secret';
process.env.GOOGLE_CALLBACK_URL =
  'http://localhost:3000/auth/google/callback';

const oauth = require(
  '../../src/services/postgres/googleOAuthService'
);

const repository = require(
  '../../src/data/postgres/oauthRepository'
);

function validProfile(overrides = {}) {
  return {
    sub: 'google-test-subject',
    email: 'google@example.test',
    iss: 'https://accounts.google.com',
    aud: 'test-client',
    exp: Math.floor(Date.now() / 1000) + 3600,
    email_verified: true,
    nonce: 'test-nonce',
    ...overrides
  };
}

function validFlow(overrides = {}) {
  return {
    state: 'test-state',
    nonce: 'test-nonce',
    codeVerifier: 'test-verifier',
    mode: 'login',
    userId: null,
    createdAt: Date.now(),
    ...overrides
  };
}

function fakeFetch() {
  return async () => ({
    ok: true,
    json: async () => ({
      id_token: 'test-id-token'
    })
  });
}

function fakeGoogle(profile = validProfile()) {
  return {
    verifyIdToken: async () => ({
      getPayload: () => profile
    })
  };
}

test('GOOGLE-01: Missing configuration', () => {
  for (const key of [
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
    'GOOGLE_CALLBACK_URL'
  ]) {
    const original = process.env[key];

    try {
      process.env[key] = '';

      assert.throws(
        () => oauth.createAuthorizationRequest(),
        { code: 'OAUTH_NOT_CONFIGURED' }
      );
    } finally {
      process.env[key] = original;
    }
  }
});

test('GOOGLE-02: Login authorization request', () => {
  const result = oauth.createAuthorizationRequest();
  const url = new URL(result.authorizationUrl);

  assert.equal(result.flow.mode, 'login');
  assert.equal(url.searchParams.get('state'), result.flow.state);
  assert.equal(url.searchParams.get('nonce'), result.flow.nonce);

  assert.equal(
    url.searchParams.get('code_challenge_method'),
    'S256'
  );

  assert.equal(
    url.searchParams.get('code_challenge'),
    oauth.createCodeChallenge(result.flow.codeVerifier)
  );
});

test('GOOGLE-03: Linking authorization request', () => {
  const result = oauth.createAuthorizationRequest({
    mode: 'link',
    userId: 1
  });

  assert.equal(result.flow.mode, 'link');
  assert.equal(result.flow.userId, 1);
});

test('GOOGLE-04: Invalid authorization mode', () => {
  assert.throws(
    () => oauth.createAuthorizationRequest({
      mode: 'invalid'
    }),
    { code: 'INVALID_OAUTH_MODE' }
  );
});

test('GOOGLE-05: Linking requires valid local user', () => {
  for (const userId of [null, 0, -1, 1.5]) {
    assert.throws(
      () => oauth.createAuthorizationRequest({
        mode: 'link',
        userId
      }),
      { code: 'AUTHENTICATION_REQUIRED' }
    );
  }
});

test('GOOGLE-06: Expired or invalid flow', () => {
  for (const flow of [
    null,
    validFlow({ createdAt: NaN }),
    validFlow({ createdAt: Date.now() + 60000 }),
    validFlow({ createdAt: Date.now() - 600000 })
  ]) {
    assert.throws(
      () => oauth.validateFlow(flow, 'test-state'),
      { code: 'OAUTH_FLOW_EXPIRED' }
    );
  }
});

test('GOOGLE-07: Invalid state', () => {
  for (const state of [
    null,
    123,
    'wrong',
    'xxxx-xxxxx'
  ]) {
    assert.throws(
      () => oauth.validateFlow(validFlow(), state),
      { code: 'INVALID_OAUTH_STATE' }
    );
  }

  assert.throws(
    () => oauth.validateFlow(
      validFlow({ state: null }),
      'test-state'
    ),
    { code: 'INVALID_OAUTH_STATE' }
  );
});

test('GOOGLE-08: Invalid stored flow mode', () => {
  assert.throws(
    () => oauth.validateFlow(
      validFlow({ mode: 'invalid' }),
      'test-state'
    ),
    { code: 'INVALID_OAUTH_MODE' }
  );
});

test('GOOGLE-09: Linking rejects invalid local session', () => {
  const flow = validFlow({
    mode: 'link',
    userId: 1
  });

  for (const userId of [null, 0, -1, 2, 1.5]) {
    assert.throws(
      () => oauth.validateFlow(
        flow,
        'test-state',
        userId
      ),
      { code: 'AUTHENTICATION_REQUIRED' }
    );
  }

  assert.doesNotThrow(
    () => oauth.validateFlow(flow, 'test-state', 1)
  );
});

test('GOOGLE-10: Missing authorization code', async () => {
  for (const code of [null, 123, '', '   ']) {
    await assert.rejects(
      () => oauth.exchangeCode(
        code,
        'test-verifier',
        fakeFetch()
      ),
      { code: 'INVALID_AUTHORIZATION_CODE' }
    );
  }
});

test('GOOGLE-11: Token exchange failure', async () => {
  await assert.rejects(
    () => oauth.exchangeCode(
      'test-code',
      'test-verifier',
      async () => ({ ok: false })
    ),
    { code: 'OAUTH_TOKEN_EXCHANGE_FAILED' }
  );
});

test('GOOGLE-12: Missing ID token', async () => {
  for (const id_token of [undefined, '', 123]) {
    await assert.rejects(
      () => oauth.exchangeCode(
        'test-code',
        'test-verifier',
        async () => ({
          ok: true,
          json: async () => ({ id_token })
        })
      ),
      { code: 'MISSING_ID_TOKEN' }
    );
  }
});

test('GOOGLE-13: Successful token exchange', async () => {
  const result = await oauth.exchangeCode(
    'test-code',
    'test-verifier',
    fakeFetch()
  );

  assert.equal(result, 'test-id-token');
});

test('GOOGLE-14: Invalid identity profile', () => {
  for (const profile of [
    null,
    validProfile({ sub: null }),
    validProfile({ sub: ' ' }),
    validProfile({ email: null }),
    validProfile({ email: ' ' })
  ]) {
    assert.throws(
      () => oauth.validateProfile(profile, 'test-nonce'),
      { code: 'INVALID_GOOGLE_PROFILE' }
    );
  }
});

test('GOOGLE-15: Invalid issuer', () => {
  assert.throws(
    () => oauth.validateProfile(
      validProfile({ iss: 'invalid-issuer' }),
      'test-nonce'
    ),
    { code: 'INVALID_GOOGLE_ISSUER' }
  );
});

test('GOOGLE-16: Invalid audience', () => {
  assert.throws(
    () => oauth.validateProfile(
      validProfile({ aud: 'wrong-client' }),
      'test-nonce'
    ),
    { code: 'INVALID_GOOGLE_AUDIENCE' }
  );
});

test('GOOGLE-17: Expired token', () => {
  for (const exp of [NaN, 0]) {
    assert.throws(
      () => oauth.validateProfile(
        validProfile({ exp }),
        'test-nonce'
      ),
      { code: 'EXPIRED_GOOGLE_TOKEN' }
    );
  }
});

test('GOOGLE-18: Unverified email', () => {
  assert.throws(
    () => oauth.validateProfile(
      validProfile({ email_verified: false }),
      'test-nonce'
    ),
    { code: 'GOOGLE_EMAIL_NOT_VERIFIED' }
  );
});

test('GOOGLE-19: Invalid nonce', () => {
  assert.throws(
    () => oauth.validateProfile(
      validProfile(),
      'wrong-nonce'
    ),
    { code: 'INVALID_OAUTH_NONCE' }
  );
});

test('GOOGLE-20: Valid identity', () => {
  for (const iss of [
    'accounts.google.com',
    'https://accounts.google.com'
  ]) {
    const result = oauth.validateProfile(
      validProfile({ iss }),
      'test-nonce'
    );

    assert.deepEqual(result, {
      sub: 'google-test-subject',
      email: 'google@example.test',
      email_verified: true
    });
  }
});

test('GOOGLE-21: Verify Google identity', async () => {
  const result = await oauth.verifyGoogleIdentity(
    'test-id-token',
    'test-nonce',
    fakeGoogle()
  );

  assert.equal(result.sub, 'google-test-subject');
});

test('AC-12 GOOGLE-22: Successful account linking', async (t) => {
  const user = {
    id: 1,
    role: 'user',
    email: 'google@example.test'
  };

  const link = t.mock.method(
    repository,
    'linkAccount',
    async () => user
  );

  const result = await oauth.completeAuthentication({
    code: 'test-code',
    state: 'test-state',
    flow: validFlow({
      mode: 'link',
      userId: 1
    }),
    currentUserId: 1,
    fetchClient: fakeFetch(),
    googleClient: fakeGoogle()
  });

  assert.deepEqual(result, user);
  assert.equal(link.mock.callCount(), 1);
});

test('AC-12 GOOGLE-23: Login with linked account', async (t) => {
  const user = {
    id: 1,
    role: 'user',
    email: 'google@example.test'
  };

  t.mock.method(
    repository,
    'findByProviderSubject',
    async () => user
  );

  const result = await oauth.completeAuthentication({
    code: 'test-code',
    state: 'test-state',
    flow: validFlow(),
    fetchClient: fakeFetch(),
    googleClient: fakeGoogle()
  });

  assert.deepEqual(result, user);
});

test('GOOGLE-24: Login with unlinked account', async (t) => {
  t.mock.method(
    repository,
    'findByProviderSubject',
    async () => undefined
  );

  await assert.rejects(
    () => oauth.completeAuthentication({
      code: 'test-code',
      state: 'test-state',
      flow: validFlow(),
      fetchClient: fakeFetch(),
      googleClient: fakeGoogle()
    }),
    { code: 'GOOGLE_ACCOUNT_NOT_LINKED' }
  );
});

test('GOOGLE-25: Default Google client', async (t) => {
  const { OAuth2Client } = require('google-auth-library');

  t.mock.method(
    OAuth2Client.prototype,
    'verifyIdToken',
    async () => ({
      getPayload: () => validProfile()
    })
  );

  const result = await oauth.verifyGoogleIdentity(
    'test-id-token',
    'test-nonce'
  );

  assert.equal(result.sub, 'google-test-subject');
});

test('GOOGLE-26: Default fetch client', async (t) => {
  t.mock.method(globalThis, 'fetch', fakeFetch());

  const result = await oauth.exchangeCode(
    'test-code',
    'test-verifier'
  );

  assert.equal(result, 'test-id-token');
});

test('AC-12 GOOGLE-27: Reject login with mismatching email', async (t) => {
  t.mock.method(
    repository,
    'findByProviderSubject',
    async () => ({
      id: 1,
      role: 'user',
      email: 'different@example.test'
    })
  );

  await assert.rejects(
    () => oauth.completeAuthentication({
      code: 'test-code',
      state: 'test-state',
      flow: validFlow(),
      fetchClient: fakeFetch(),
      googleClient: fakeGoogle()
    }),
    { code: 'OAUTH_EMAIL_MISMATCH' }
  );
});

test('AC-12 GOOGLE-28: Normalize matching login email', async (t) => {
  const user = {
    id: 1,
    role: 'user',
    email: ' GOOGLE@EXAMPLE.TEST '
  };

  t.mock.method(
    repository,
    'findByProviderSubject',
    async () => user
  );

  const result = await oauth.completeAuthentication({
    code: 'test-code',
    state: 'test-state',
    flow: validFlow(),
    fetchClient: fakeFetch(),
    googleClient: fakeGoogle()
  });

  assert.deepEqual(result, user);
});

test('AC-12 GOOGLE-29: Reject missing local email', async (t) => {
  t.mock.method(
    repository,
    'findByProviderSubject',
    async () => ({
      id: 1,
      role: 'user'
    })
  );

  await assert.rejects(
    () => oauth.completeAuthentication({
      code: 'test-code',
      state: 'test-state',
      flow: validFlow(),
      fetchClient: fakeFetch(),
      googleClient: fakeGoogle()
    }),
    { code: 'OAUTH_EMAIL_MISMATCH' }
  );
});
