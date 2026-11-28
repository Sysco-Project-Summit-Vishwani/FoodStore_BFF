const { verifyAccessToken } = require('../services/cognitoService');

const authenticate = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (!/^bearer$/i.test(scheme || '') || !token) {
    return res.status(401).json({ status: 401, message: 'Missing bearer token' });
  }
  try {
    const payload = await verifyAccessToken(token);
    req.user = { sub: payload.sub, groups: payload['cognito:groups'] || [] };
    next();
  } catch {
    res.status(401).json({ status: 401, message: 'Invalid or expired token' });
  }
};

const requireGroup = (...groups) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ status: 401, message: 'Not authenticated' });
  if (!groups.some((g) => req.user.groups.includes(g))) {
    return res.status(403).json({ status: 403, message: 'Forbidden' });
  }
  next();
};

module.exports = { authenticate, requireGroup };