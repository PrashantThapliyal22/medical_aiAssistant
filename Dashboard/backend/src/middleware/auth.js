const { verify } = require('../config/jwt');

/**
 * authenticate — verifies JWT, attaches { userId, clinicId, role } to req.user.
 * clinicId is the multi-tenant isolation key used in every DB query.
 */
function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid token' });
  }

  try {
    const decoded = verify(header.split(' ')[1]);
    req.user = {
      userId:   decoded.userId,
      clinicId: decoded.clinicId,  // 🔑 always scope DB queries to this
      role:     decoded.role,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Token expired or invalid' });
  }
}

/**
 * authorize — role guard.
 * Usage: router.post('/', authenticate, authorize('admin', 'doctor'), handler)
 */
function authorize(...roles) {
  return (req, res, next) => {
    // Superadmin passes all role checks
    if (req.user?.role === 'superadmin') return next();
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

module.exports = { authenticate, authorize };
