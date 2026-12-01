
function notFound(req, res) {
  return res.status(404).json({
    error: 'Not found',
  });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Invalid JSON',
    });
  }

  console.error(
    'Request failed:',
    error.code || error.name
  );

  return res.status(500).json({
    error: 'Internal server error',
  });
}

module.exports = {
  notFound,
  errorHandler,
};
