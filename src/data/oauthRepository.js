const { openDatabase } = require('./database');

function findByProviderSubject(provider, subject) {
  const db = openDatabase();

  try {
    return db.prepare(`
      SELECT
        u.id,
        u.name,
        u.email,
        u.role
      FROM oauth_accounts AS oa
      INNER JOIN users AS u
        ON u.id = oa.user_id
      WHERE oa.provider = ?
        AND oa.provider_subject = ?
    `).get(provider, subject);
  } finally {
    db.close();
  }
}

function findByUserId(userId, provider) {
  const db = openDatabase();

  try {
    return db.prepare(`
      SELECT
        id,
        user_id,
        provider,
        provider_subject,
        provider_email,
        created_at
      FROM oauth_accounts
      WHERE user_id = ?
        AND provider = ?
    `).get(userId, provider);
  } finally {
    db.close();
  }
}

function linkAccount(userId, profile) {
  const db = openDatabase();

  try {
    const transaction = db.transaction(() => {
      const user = db.prepare(`
        SELECT id, name, email, role
        FROM users
        WHERE id = ?
      `).get(userId);

      if (!user) {
        const error = new Error('User not found');
        error.code = 'USER_NOT_FOUND';
        throw error;
      }

      const existing = db.prepare(`
        SELECT user_id
        FROM oauth_accounts
        WHERE provider = ?
          AND provider_subject = ?
      `).get('google', profile.sub);

      if (existing && existing.user_id !== userId) {
        const error = new Error(
          'Google account is already linked to another user'
        );

        error.code = 'OAUTH_ACCOUNT_ALREADY_LINKED';
        throw error;
      }

      const current = db.prepare(`
        SELECT provider_subject
        FROM oauth_accounts
        WHERE user_id = ?
          AND provider = ?
      `).get(userId, 'google');

      if (current && current.provider_subject !== profile.sub) {
        const error = new Error(
          'A different Google account is already linked'
        );

        error.code = 'OAUTH_PROVIDER_ALREADY_LINKED';
        throw error;
      }

      if (!existing) {
        db.prepare(`
          INSERT INTO oauth_accounts (
            user_id,
            provider,
            provider_subject,
            provider_email
          )
          VALUES (?, ?, ?, ?)
        `).run(
          userId,
          'google',
          profile.sub,
          profile.email
        );
      }

      return user;
    });

    return transaction.immediate();
  } finally {
    db.close();
  }
}

module.exports = {
  findByProviderSubject,
  findByUserId,
  linkAccount,
};