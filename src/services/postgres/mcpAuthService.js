const crypto = require('node:crypto');

const userRepository = require(
  '../../data/postgres/userRepository'
);

const sessionRepository = require(
  '../../data/postgres/sessionRepository'
);

function verifySessionToken(token, secret) {
  if (
    typeof token !== 'string' ||
    !token.startsWith('s:') ||
    typeof secret !== 'string' ||
    !secret.trim()
  ) {
    throw new Error('Invalid MCP session');
  }

  const signedValue = token.slice(2);
  const separator = signedValue.lastIndexOf('.');

  if (separator <= 0) {
    throw new Error('Invalid MCP session');
  }

  const sid = signedValue.slice(0, separator);
  const signature = signedValue.slice(separator + 1);

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(sid)
    .digest('base64')
    .replace(/=+$/, '');

  const actual = Buffer.from(signature);
  const expected = Buffer.from(expectedSignature);

  if (
    actual.length !== expected.length ||
    !crypto.timingSafeEqual(actual, expected)
  ) {
    throw new Error('Invalid MCP session');
  }

  return sid;
}

async function authenticateMcpCaller() {
  const token = process.env.MCP_SESSION_TOKEN;

  if (!token) {
    throw new Error('MCP authentication required');
  }

  const sid = verifySessionToken(
    token,
    process.env.SESSION_SECRET
  );

  const sessionData =
    await sessionRepository.findSession(sid);

  const userId = sessionData?.user?.id;

  if (
    !Number.isSafeInteger(userId) ||
    userId <= 0 ||
    userId > 2147483647
  ) {
    throw new Error('Invalid MCP session');
  }

  const user = await userRepository.findUserById(
    userId
  );

  if (!user) {
    throw new Error('Invalid MCP session');
  }

  if (user.role !== 'user') {
    throw new Error('MCP access forbidden');
  }

  return user;
}

module.exports = {
  authenticateMcpCaller,
};
