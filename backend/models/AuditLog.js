import { query } from '../config/db.js';

export const AuditLog = {
  async record({
    actorId = null,
    actorRole,
    action,
    targetType,
    targetId = '',
    department = '',
    details = {},
    ipAddress = '',
  }) {
    try {
      await query(
        `INSERT INTO audit_logs (
          actor_id, actor_role, action, target_type, target_id, department, details, ip_address
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          actorId,
          actorRole,
          action,
          targetType,
          String(targetId || ''),
          department || '',
          JSON.stringify(details || {}),
          ipAddress || '',
        ]
      );
    } catch (err) {
      console.error('[AuditLog Error]:', err.message);
    }
  },

  async findRecent({ limit = 25, department = null } = {}) {
    const params = [];
    let where = '';
    if (department) {
      params.push(department);
      where = `WHERE al.department = $1`;
    }
    params.push(Math.min(100, Math.max(1, Number(limit) || 25)));
    const sql = `
      SELECT al.*, u.name AS actor_name, u.email AS actor_email
      FROM audit_logs al
      LEFT JOIN users u ON al.actor_id = u.id
      ${where}
      ORDER BY al.created_at DESC
      LIMIT $${params.length}
    `;
    const res = await query(sql, params);
    return res.rows.map((r) => ({
      id: r.id,
      actorId: r.actor_id,
      actorName: r.actor_name || 'System',
      actorEmail: r.actor_email || '',
      actorRole: r.actor_role,
      action: r.action,
      targetType: r.target_type,
      targetId: r.target_id,
      department: r.department,
      details: r.details || {},
      ipAddress: r.ip_address,
      createdAt: r.created_at,
    }));
  },
};
