const crypto = require('node:crypto');

const userRepository = require(
  '../../data/postgres/userRepository'
);

async function authenticateMcpCaller() {
  const token = process.env.MCP_TOKEN;
  const expectedHash = process.env.MCP_TOKEN_SHA256;

  const userId = Number(
    process.env.MCP_USER_ID
  );

  if (
    !token ||
    !expectedHash ||
    !/^[a-f0-9]{64}$/i.test(expectedHash) ||
    !Number.isSafeInteger(userId) ||
    userId <= 0
  ) {
    throw new Error('MCP authentication required');
  }

  const actualHash = crypto
    .createHash('sha256')
    .update(token)
    .digest();

  const expected = Buffer.from(
    expectedHash,
    'hex'
  );

  if (
    !crypto.timingSafeEqual(
      actualHash,
      expected
    )
  ) {
    throw new Error('Invalid MCP credentials');
  }

  const user = await userRepository.findUserById(
    userId
  );

  if (!user) {
    throw new Error('MCP user not found');
  }

  if (!['user', 'admin'].includes(user.role)) {
    throw new Error('MCP access forbidden');
  }

  return user;
}

module.exports = {
  authenticateMcpCaller,
};