import { query } from '../config/db.js';

export const Department = {
  async findAll() {
    const sql = `
      SELECT
        d.*,
        COUNT(DISTINCT CASE WHEN u.role = 'STUDENT' THEN u.id END)::int AS student_count,
        COUNT(DISTINCT CASE WHEN u.role = 'DEPARTMENT_ADMIN' THEN u.id END)::int AS admin_count
      FROM departments d
      LEFT JOIN users u ON (u.department_id = d.id OR LOWER(TRIM(u.department)) = LOWER(TRIM(d.name)))
      GROUP BY d.id
      ORDER BY d.name ASC
    `;
    const res = await query(sql);
    return res.rows.map((r) => ({
      id: r.id,
      _id: r.id,
      name: r.name,
      code: r.code,
      description: r.description || '',
      studentCount: r.student_count || 0,
      adminCount: r.admin_count || 0,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  },

  async findById(id) {
    if (!id) return null;
    const res = await query('SELECT * FROM departments WHERE id = $1 LIMIT 1', [id]);
    if (res.rows.length === 0) return null;
    const r = res.rows[0];
    return {
      id: r.id,
      _id: r.id,
      name: r.name,
      code: r.code,
      description: r.description || '',
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  },

  async findByName(name) {
    if (!name) return null;
    const res = await query(
      'SELECT * FROM departments WHERE LOWER(TRIM(name)) = LOWER(TRIM($1)) LIMIT 1',
      [name]
    );
    if (res.rows.length === 0) return null;
    const r = res.rows[0];
    return {
      id: r.id,
      _id: r.id,
      name: r.name,
      code: r.code,
      description: r.description || '',
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  },

  async findByNameOrCode(val) {
    if (!val) return null;
    const trimmed = String(val).trim();
    const res = await query(
      `SELECT * FROM departments
       WHERE LOWER(TRIM(name)) = LOWER($1) OR LOWER(TRIM(code)) = LOWER($1)
       LIMIT 1`,
      [trimmed]
    );
    if (res.rows.length === 0) return null;
    const r = res.rows[0];
    return {
      id: r.id,
      _id: r.id,
      name: r.name,
      code: r.code,
      description: r.description || '',
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  },

  async create({ name, code, description = '' }) {
    const res = await query(
      `INSERT INTO departments (name, code, description)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [name.trim(), code.trim().toUpperCase(), description.trim()]
    );
    const r = res.rows[0];
    return {
      id: r.id,
      _id: r.id,
      name: r.name,
      code: r.code,
      description: r.description || '',
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  },

  async update(id, { name, code, description }) {
    const res = await query(
      `UPDATE departments
       SET
         name = COALESCE($1, name),
         code = COALESCE($2, code),
         description = COALESCE($3, description),
         updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [
        name !== undefined ? name.trim() : null,
        code !== undefined ? code.trim().toUpperCase() : null,
        description !== undefined ? description.trim() : null,
        id,
      ]
    );
    if (res.rows.length === 0) return null;
    const r = res.rows[0];
    return {
      id: r.id,
      _id: r.id,
      name: r.name,
      code: r.code,
      description: r.description || '',
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  },
};
