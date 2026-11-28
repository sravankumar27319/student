import bcrypt from 'bcryptjs';
import { query } from '../config/db.js';

export class UserDoc {
  constructor(row, includePassword = false) {
    this._id = row.id;
    this.id = row.id;
    this.name = row.name;
    this.email = row.email;
    if (includePassword) {
      this.password = row.password;
    }
    this.role = row.role || 'STUDENT';
    this.phone = row.phone || '';
    this.college = row.college || '';
    this.department = row.department || '';
    this.departmentId = row.department_id || null;
    this.rollNumber = row.roll_number || '';
    this.graduationYear = row.graduation_year ? Number(row.graduation_year) : null;
    this.cgpa = Number(row.cgpa || 0.0);
    this.skills = Array.isArray(row.skills) ? row.skills : [];
    this.resume = row.resume || {
      filename: null,
      originalName: null,
      url: null,
      size: 0,
      mimeType: null,
      uploadedAt: null,
    };
    this.isActive = row.is_active !== undefined ? Boolean(row.is_active) : true;
    this.createdAt = row.created_at;
    this.updatedAt = row.updated_at;
    this._originalPassword = row.password;
  }

  async matchPassword(enteredPassword) {
    const pwd = this.password || this._originalPassword;
    if (!pwd) return false;
    return await bcrypt.compare(enteredPassword, pwd);
  }

  async save() {
    let passwordHash = this.password || this._originalPassword;
    if (this.password && this.password !== this._originalPassword && !this.password.startsWith('$2')) {
      const salt = await bcrypt.genSalt(10);
      passwordHash = await bcrypt.hash(this.password, salt);
    }

    const sql = `
      UPDATE users
      SET
        name = $1,
        email = $2,
        password = $3,
        role = $4,
        phone = $5,
        college = $6,
        department = $7,
        department_id = $8,
        roll_number = $9,
        graduation_year = $10,
        cgpa = $11,
        skills = $12,
        resume = $13,
        is_active = $14,
        updated_at = NOW()
      WHERE id = $15
      RETURNING *
    `;

    const values = [
      this.name,
      this.email.toLowerCase().trim(),
      passwordHash,
      this.role,
      this.phone || '',
      this.college || '',
      this.department || '',
      this.departmentId || null,
      this.rollNumber || '',
      this.graduationYear,
      this.cgpa,
      JSON.stringify(this.skills || []),
      JSON.stringify(this.resume || {}),
      this.isActive !== undefined ? Boolean(this.isActive) : true,
      this.id,
    ];

    const res = await query(sql, values);
    if (res.rows.length === 0) {
      throw new Error('User not found during save');
    }
    return new UserDoc(res.rows[0], true);
  }

  toObject() {
    return {
      _id: this._id,
      id: this.id,
      name: this.name,
      email: this.email,
      role: this.role,
      phone: this.phone,
      college: this.college,
      department: this.department,
      departmentId: this.departmentId,
      rollNumber: this.rollNumber,
      graduationYear: this.graduationYear,
      cgpa: this.cgpa,
      skills: this.skills,
      resume: this.resume,
      isActive: this.isActive,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

class UserQueryBuilder {
  constructor(whereConditions = [], params = []) {
    this.whereConditions = whereConditions;
    this.params = params;
    this._sort = 'created_at DESC';
    this._skip = 0;
    this._limit = null;
    this._selectPassword = false;
  }

  select(fields) {
    if (typeof fields === 'string') {
      if (fields.includes('+password')) this._selectPassword = true;
      if (fields.includes('-password')) this._selectPassword = false;
    }
    return this;
  }

  sort(sortObj) {
    if (typeof sortObj === 'object') {
      const parts = [];
      for (const [key, val] of Object.entries(sortObj)) {
        const col = key === 'createdAt' ? 'created_at' : key;
        const dir = val === -1 || val === 'desc' ? 'DESC' : 'ASC';
        parts.push(`${col} ${dir}`);
      }
      if (parts.length > 0) this._sort = parts.join(', ');
    } else if (typeof sortObj === 'string') {
      this._sort = sortObj;
    }
    return this;
  }

  skip(num) {
    this._skip = Math.max(0, parseInt(num, 10) || 0);
    return this;
  }

  limit(num) {
    this._limit = Math.max(1, parseInt(num, 10) || 10);
    return this;
  }

  async execute() {
    let sql = 'SELECT * FROM users';
    if (this.whereConditions.length > 0) {
      sql += ' WHERE ' + this.whereConditions.join(' AND ');
    }
    if (this._sort) {
      sql += ` ORDER BY ${this._sort}`;
    }
    if (this._limit !== null) {
      sql += ` LIMIT ${this._limit}`;
    }
    if (this._skip > 0) {
      sql += ` OFFSET ${this._skip}`;
    }

    const res = await query(sql, this.params);
    return res.rows.map((row) => new UserDoc(row, this._selectPassword));
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
}

class SingleUserQueryBuilder {
  constructor(sql, params) {
    this.sql = sql;
    this.params = params;
    this._selectPassword = false;
  }

  select(fields) {
    if (typeof fields === 'string') {
      if (fields.includes('+password')) this._selectPassword = true;
      if (fields.includes('-password')) this._selectPassword = false;
    }
    return this;
  }

  async execute() {
    const res = await query(this.sql, this.params);
    if (res.rows.length === 0) return null;
    return new UserDoc(res.rows[0], this._selectPassword);
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
}

export const User = {
  async create(userData) {
    let passwordHash = userData.password;
    if (passwordHash && !passwordHash.startsWith('$2')) {
      const salt = await bcrypt.genSalt(10);
      passwordHash = await bcrypt.hash(passwordHash, salt);
    }

    const sql = `
      INSERT INTO users (
        name,
        email,
        password,
        role,
        phone,
        college,
        department,
        department_id,
        roll_number,
        graduation_year,
        cgpa,
        skills,
        resume,
        is_active
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      RETURNING *
    `;

    const values = [
      userData.name,
      userData.email.toLowerCase().trim(),
      passwordHash,
      userData.role || 'STUDENT',
      userData.phone || '',
      userData.college || '',
      userData.department || '',
      userData.departmentId || null,
      userData.rollNumber || '',
      userData.graduationYear ? Number(userData.graduationYear) : null,
      userData.cgpa !== undefined ? Number(userData.cgpa) : 0.0,
      JSON.stringify(userData.skills || []),
      JSON.stringify(userData.resume || {}),
      userData.isActive !== undefined ? Boolean(userData.isActive) : true,
    ];

    const res = await query(sql, values);
    return new UserDoc(res.rows[0], true);
  },

  findOne(conditions = {}) {
    const where = [];
    const params = [];

    if (conditions.email) {
      params.push(typeof conditions.email === 'string' ? conditions.email.toLowerCase().trim() : conditions.email);
      where.push(`LOWER(email) = LOWER($${params.length})`);
    }
    if (conditions.rollNumber) {
      params.push(String(conditions.rollNumber).trim());
      where.push(`LOWER(TRIM(roll_number)) = LOWER(TRIM($${params.length}))`);
    }
    if (conditions._id || conditions.id) {
      params.push(conditions._id || conditions.id);
      where.push(`id = $${params.length}`);
    }
    if (conditions.role) {
      params.push(conditions.role);
      where.push(`role = $${params.length}`);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const sql = `SELECT * FROM users ${whereClause} LIMIT 1`;
    return new SingleUserQueryBuilder(sql, params);
  },

  findById(id) {
    if (!id) return new SingleUserQueryBuilder('SELECT * FROM users WHERE 1=0', []);
    const sql = 'SELECT * FROM users WHERE id = $1 LIMIT 1';
    return new SingleUserQueryBuilder(sql, [id]);
  },

  find(filter = {}) {
    const where = [];
    const params = [];

    if (filter.role) {
      params.push(filter.role);
      where.push(`role = $${params.length}`);
    }

    if (filter.department && filter.department !== 'All') {
      params.push(filter.department);
      where.push(`department = $${params.length}`);
    }

    if (filter.cgpa) {
      if (filter.cgpa.$gte !== undefined) {
        params.push(filter.cgpa.$gte);
        where.push(`cgpa >= $${params.length}`);
      }
    }

    if (filter.$or && Array.isArray(filter.$or)) {
      const orClauses = [];
      for (const cond of filter.$or) {
        if (cond.name && cond.name.$regex) {
          params.push(`%${cond.name.$regex}%`);
          orClauses.push(`name ILIKE $${params.length}`);
        } else if (cond.email && cond.email.$regex) {
          params.push(`%${cond.email.$regex}%`);
          orClauses.push(`email ILIKE $${params.length}`);
        } else if (cond.rollNumber && cond.rollNumber.$regex) {
          params.push(`%${cond.rollNumber.$regex}%`);
          orClauses.push(`roll_number ILIKE $${params.length}`);
        } else if (cond.college && cond.college.$regex) {
          params.push(`%${cond.college.$regex}%`);
          orClauses.push(`college ILIKE $${params.length}`);
        }
      }
      if (orClauses.length > 0) {
        where.push(`(${orClauses.join(' OR ')})`);
      }
    }

    return new UserQueryBuilder(where, params);
  },

  async countDocuments(filter = {}) {
    const where = [];
    const params = [];

    if (filter.role) {
      params.push(filter.role);
      where.push(`role = $${params.length}`);
    }
    if (filter.department && filter.department !== 'All') {
      params.push(filter.department);
      where.push(`department = $${params.length}`);
    }
    if (filter.cgpa && filter.cgpa.$gte !== undefined) {
      params.push(filter.cgpa.$gte);
      where.push(`cgpa >= $${params.length}`);
    }
    if (filter.$or && Array.isArray(filter.$or)) {
      const orClauses = [];
      for (const cond of filter.$or) {
        if (cond.name && cond.name.$regex) {
          params.push(`%${cond.name.$regex}%`);
          orClauses.push(`name ILIKE $${params.length}`);
        } else if (cond.email && cond.email.$regex) {
          params.push(`%${cond.email.$regex}%`);
          orClauses.push(`email ILIKE $${params.length}`);
        } else if (cond.rollNumber && cond.rollNumber.$regex) {
          params.push(`%${cond.rollNumber.$regex}%`);
          orClauses.push(`roll_number ILIKE $${params.length}`);
        } else if (cond.college && cond.college.$regex) {
          params.push(`%${cond.college.$regex}%`);
          orClauses.push(`college ILIKE $${params.length}`);
        }
      }
      if (orClauses.length > 0) {
        where.push(`(${orClauses.join(' OR ')})`);
      }
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const res = await query(`SELECT COUNT(*)::int AS count FROM users ${whereClause}`, params);
    return res.rows[0].count;
  },

  async deleteMany(filter = {}) {
    const where = [];
    const params = [];
    if (filter._id) {
      params.push(filter._id);
      where.push(`id = $${params.length}`);
    }
    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    return await query(`DELETE FROM users ${whereClause}`, params);
  },

  async aggregate(pipeline = []) {
    // Pipeline: Department stats for students
    // [{ $match: { role: 'STUDENT', department: { $ne: '' } } }, { $group: { _id: '$department', total: { $sum: 1 } } }, { $sort: { total: -1 } }]
    const sql = `
      SELECT department AS "_id", COUNT(*)::int AS "total"
      FROM users
      WHERE role = 'STUDENT' AND department != '' AND department IS NOT NULL
      GROUP BY department
      ORDER BY "total" DESC
    `;
    const res = await query(sql);
    return res.rows;
  },
};
