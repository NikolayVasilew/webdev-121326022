const bcrypt = require('bcryptjs');
const userRepository = require('../data/userRepository');

async function authenticateUser(email, password) {
  if (!email || !password) {
    return null;
  }
  const user = userRepository.findUserByEmail(email);
  if (!user) {
    return null;
  }
  const passwordMatch = bcrypt.compareSync(password, user.password_hash);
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
