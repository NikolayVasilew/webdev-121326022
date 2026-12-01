
const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  generateRecommendations
} = require('../../src/clients/geminiClient');

const options = {
  apiKey: 'fake-test-key',
  model: 'test-model'
};

const events = [
  {
    id: 1,
    title: 'Programming event'
  }
];

test('GEMINI-01: Missing API key', async () => {
  for (const apiKey of ['', '   ', null]) {
    await assert.rejects(
      () => generateRecommendations(events, {
        ...options,
        apiKey
      }),
      { message: 'GEMINI_API_KEY_MISSING' }
    );
  }
});

test('GEMINI-02: Missing model', async () => {
  for (const model of ['', '   ', null]) {
    await assert.rejects(
      () => generateRecommendations(events, {
        ...options,
        model
      }),
      { message: 'GEMINI_MODEL_MISSING' }
    );
  }
});

test('GEMINI-03: Successful response', async () => {
  const result = await generateRecommendations(events, {
    ...options,
    model: 'models/test-model',
    fetchClient: async (url, request) => {
      assert.match(
        url,
        /models\/test-model:generateContent$/
      );

      assert.equal(request.method, 'POST');

      assert.equal(
        request.headers['x-goog-api-key'],
        'fake-test-key'
      );

      const body = JSON.parse(request.body);

      assert.equal(
        body.generationConfig.responseMimeType,
        'application/json'
      );

      return {
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [
                { thought: true, text: 'Ignored' },
                { text: '{"eventIds":[1]}' },
                {}
              ]
            }
          }]
        })
      };
    }
  });

  assert.deepEqual(result, { eventIds: [1] });
});

test('GEMINI-04: HTTP failure', async () => {
  await assert.rejects(
    () => generateRecommendations(events, {
      ...options,
      fetchClient: async () => ({
        ok: false,
        status: 429
      })
    }),
    { message: 'GEMINI_HTTP_429' }
  );
});

test('GEMINI-05: Empty response', async () => {
  for (const data of [
    {},
    { candidates: [] },
    { candidates: [{}] },
    { candidates: [{ content: {} }] },
    {
      candidates: [{
        content: { parts: [] }
      }]
    }
  ]) {
    await assert.rejects(
      () => generateRecommendations(events, {
        ...options,
        fetchClient: async () => ({
          ok: true,
          json: async () => data
        })
      }),
      { message: 'GEMINI_EMPTY_RESPONSE' }
    );
  }
});

test('GEMINI-06: Invalid JSON', async () => {
  await assert.rejects(
    () => generateRecommendations(events, {
      ...options,
      fetchClient: async () => ({
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{ text: 'invalid JSON' }]
            }
          }]
        })
      })
    }),
    SyntaxError
  );
});

test('GEMINI-07: Network failure', async () => {
  await assert.rejects(
    () => generateRecommendations(events, {
      ...options,
      fetchClient: async () => {
        throw new Error('Network unavailable');
      }
    }),
    { message: 'Network unavailable' }
  );
});
