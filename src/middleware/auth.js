function requireAuth(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }

  if (req.originalUrl.startsWith('/api/')) {
    return res.status(401).json({
      error: 'Unauthorized',
    });
  }

  return res.redirect('/login');
}

function requireOrganizer(req, res, next) {
  return requireAuth(req, res, () => {
    if (req.session.user.role === 'admin') {
      return next();
    }

    if (req.originalUrl.startsWith('/api/')) {
      return res.status(403).json({
        code: 'FORBIDDEN',
        error: 'Forbidden',
      });
    }

    return res.status(403).send('Forbidden');
  });
}

module.exports = {
  requireAuth,
  requireOrganizer,
};