const logger = require('../utils/logger');

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = err.status || err.statusCode || 500;
  let message = err.message;

  if (err.isAxiosError) {
    if (err.response) {
      const upstream = err.response.status;
      if (upstream >= 400 && upstream < 500) {          // client error
        message = err.response.data?.message || 'Request rejected by upstream service';
      } else {                                          // upstream bug
        status = 502;
        message = 'Upstream service error';
      }
    } else {                                            // connection refused
      status = 503;
      message = 'Upstream service unavailable';
    }
  } else if (err.name === 'MulterError') {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
  }

  logger.error(`${req.method} ${req.originalUrl} -> ${status}: ${err.message}`);
  if (status >= 500 && !err.isAxiosError) message = 'Internal server error';
  res.status(status).json({ status, message });
}

module.exports = errorHandler;