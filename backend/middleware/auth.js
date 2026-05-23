const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token — please login again' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired — please login again' });
  }
};

const superAdminOnly = (req, res, next) => {
  if (req.user.role !== 'superadmin') return res.status(403).json({ error: 'Super admin access required' });
  next();
};

const companyAdminOnly = (req, res, next) => {
  if (req.user.role !== 'admin' && req.user.role !== 'superadmin')
    return res.status(403).json({ error: 'Admin access required' });
  next();
};

// Tenant guard: sets req.companyId scoped to the logged-in user's company
const tenantGuard = (req, res, next) => {
  if (req.user.role === 'superadmin') return next();
  if (!req.user.companyId) return res.status(403).json({ error: 'No company assigned to token' });
  req.companyId = req.user.companyId;
  next();
};

module.exports = { authMiddleware, superAdminOnly, companyAdminOnly, tenantGuard };
