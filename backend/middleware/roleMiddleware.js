export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `User role '${req.user.role}' is not authorized to access this resource`,
      });
    }

    next();
  };
};

/**
 * Enforces department scoping for DEPARTMENT_ADMIN users.
 * Always derives the department from the authenticated user (never from request params/query/body).
 * MAIN_ADMIN is not restricted to a single department.
 */
export const requireDepartmentScope = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Not authenticated',
    });
  }

  if (req.user.role === 'MAIN_ADMIN') {
    req.departmentScope = null;
    return next();
  }

  if (req.user.role === 'DEPARTMENT_ADMIN') {
    if (!req.user.department || !req.user.department.trim()) {
      return res.status(403).json({
        success: false,
        message: 'Department Admin account has no assigned department',
      });
    }
    req.departmentScope = req.user.department.trim();
    return next();
  }

  return res.status(403).json({
    success: false,
    message: 'Not authorized to access departmental resources',
  });
};
