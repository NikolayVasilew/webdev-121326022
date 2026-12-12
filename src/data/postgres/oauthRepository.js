const {
  query,
  withTransaction,
} = require('./database');

function oauthError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

async function findByProviderSubject(provider, subject) {
  const result = await query(`
    SELECT u.id, u.name, u.email, u.role
    FROM oauth_accounts AS oa
    INNER JOIN users AS u ON u.id = oa.user_id
    WHERE oa.provider = $1
      AND oa.provider_subject = $2
  `, [provider, subject]);

  return result.rows[0];
}

async function findByUserId(userId, provider) {
  const result = await query(`
    SELECT id, user_id, provider,
           provider_subject, provider_email,
           created_at
    FROM oauth_accounts
    WHERE user_id = $1
      AND provider = $2
  `, [userId, provider]);

  return result.rows[0];
}

async function linkAccount(userId, profile) {
  return withTransaction(async (db) => {
    await db.query(
      'SELECT pg_advisory_xact_lock($1)',
      [121326023]
    );

    const userResult = await db.query(`
      SELECT id, name, email, role
      FROM users
      WHERE id = $1
      FOR UPDATE
    `, [userId]);

    const user = userResult.rows[0];

    if (!user) {
      throw oauthError(
        'USER_NOT_FOUND',
        'User not found'
      );
    }

    if (profile.email_verified !== true) {
      throw oauthError(
        'GOOGLE_EMAIL_NOT_VERIFIED',
        'Google email must be verified'
      );
    }

    if (
      typeof profile.email !== 'string' ||
      user.email.trim().toLowerCase() !==
        profile.email.trim().toLowerCase()
    ) {
      throw oauthError(
        'OAUTH_EMAIL_MISMATCH',
        'Google email must match the local account email'
      );
    }

    const existingResult = await db.query(`
      SELECT user_id
      FROM oauth_accounts
      WHERE provider = $1
        AND provider_subject = $2
    `, ['google', profile.sub]);

    const existing = existingResult.rows[0];

    if (existing && existing.user_id !== userId) {
      throw oauthError(
        'OAUTH_ACCOUNT_ALREADY_LINKED',
        'Google account is already linked to another user'
      );
    }

    const currentResult = await db.query(`
      SELECT provider_subject
      FROM oauth_accounts
      WHERE user_id = $1
        AND provider = $2
    `, [userId, 'google']);

    const current = currentResult.rows[0];

    if (current && current.provider_subject !== profile.sub) {
      throw oauthError(
        'OAUTH_PROVIDER_ALREADY_LINKED',
        'A different Google account is already linked'
      );
    }

    if (!existing) {
      await db.query(`
        INSERT INTO oauth_accounts (
          user_id,
          provider,
          provider_subject,
          provider_email
        )
        VALUES ($1, $2, $3, $4)
      `, [
        userId,
        'google',
        profile.sub,
        profile.email
      ]);
    }

    return user;
  });
}

module.exports = {
  findByProviderSubject,
  findByUserId,
  linkAccount,
};
