function validateConfig(env = process.env) {
  const errors = [];
  const secret = env.SESSION_SECRET;

  if (
    typeof secret !== 'string' ||
    !secret.trim() ||
    secret.trim() === 'eventhub-super-secret-key'
  ) {
    errors.push('missing SESSION_SECRET: see .env.example');
  }

  return errors;
}

function enforceConfig(env = process.env) {
  const errors = validateConfig(env);

  if (errors.length > 0) {
    for (const error of errors) {
      console.error(error);
    }

    process.exit(1);
  }
}

module.exports = {
  validateConfig,
  enforceConfig,
};
