const bcrypt = require('bcryptjs');

const userRepository = require(
  '../../data/postgres/userRepository'
);

async function authenticateUser(email, password) {
  if (!email || !password) {
    return null;
  }

  const user = await userRepository.findUserByEmail(email);

  if (!user) {
    return null;
  }

  const passwordMatch = await bcrypt.compare(
    password,
    user.password_hash
  );

  if (!passwordMatch) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

module.exports = {
  authenticateUser,
};
