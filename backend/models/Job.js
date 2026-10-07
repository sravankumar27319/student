import { query } from '../config/db.js';

export class JobDoc {
  constructor(row, populatedCreatedBy = null) {
    this._id = row.id;
    this.id = row.id;
    this.title = row.title;
    this.company = row.company;
    this.description = row.description;
    this.location = row.location;
    this.employmentType = row.employment_type || 'Full-time';
    this.skills = Array.isArray(row.skills) ? row.skills : [];
    this.eligibility = row.eligibility || { minCgpa: 0, departments: [] };
    this.salary = row.salary;
    this.deadline = row.deadline;
    this.status = row.status || 'OPEN';
    this.createdBy = populatedCreatedBy || row.created_by;
    this.createdAt = row.created_at;
    this.updatedAt = row.updated_at;
  }

  async save() {
    const sql = `
      UPDATE jobs
      SET
        title = $1,
        company = $2,
        description = $3,
        location = $4,
        employment_type = $5,
        skills = $6,
        eligibility = $7,
        salary = $8,
        deadline = $9,
        status = $10,
        updated_at = NOW()
      WHERE id = $11
      RETURNING *
    `;

    const values = [
      this.title,
      this.company,
      this.description,
      this.location,
      this.employmentType,
      JSON.stringify(this.skills || []),
      JSON.stringify(this.eligibility || { minCgpa: 0, departments: [] }),
      this.salary,
      this.deadline,
      this.status,
      this.id,
    ];

    const res = await query(sql, values);
    if (res.rows.length === 0) {
      throw new Error('Job not found during save');
    }
    return new JobDoc(res.rows[0]);
  }

  async deleteOne() {
    await query('DELETE FROM jobs WHERE id = $1', [this.id]);
    return { deleted: true };
  }

  toObject() {
    return {
      _id: this._id,
      id: this.id,
      title: this.title,
      company: this.company,
      description: this.description,
      location: this.location,
      employmentType: this.employmentType,
      skills: this.skills,
      eligibility: this.eligibility,
      salary: this.salary,
      deadline: this.deadline,
      status: this.status,
      createdBy: this.createdBy,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

class JobQueryBuilder {
  constructor(whereConditions = [], params = []) {
    this.whereConditions = whereConditions;
    this.params = params;
    this._sort = 'deadline ASC';
    this._skip = 0;
    this._limit = null;
    this._populateCreatedBy = false;
  }

  populate(field, subfields) {
    if (field === 'createdBy') {
      this._populateCreatedBy = true;
    }
    return this;
  }

  sort(sortObj) {
    if (typeof sortObj === 'object') {
      const parts = [];
      for (const [key, val] of Object.entries(sortObj)) {
        const col = key === 'createdAt' ? 'j.created_at' : `j.${key}`;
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
    let sql = `
      SELECT
        j.*,
        u.id AS user_id,
        u.name AS user_name,
        u.email AS user_email
      FROM jobs j
      LEFT JOIN users u ON j.created_by = u.id
    `;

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
    return res.rows.map((row) => {
      let createdBy = row.created_by;
      if (this._populateCreatedBy && row.user_id) {
        createdBy = {
          _id: row.user_id,
          id: row.user_id,
          name: row.user_name,
          email: row.user_email,
        };
      }
      return new JobDoc(row, createdBy);
    });
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
}

class SingleJobQueryBuilder {
  constructor(id) {
    this.id = id;
    this._populateCreatedBy = false;
  }

  populate(field, subfields) {
    if (field === 'createdBy') {
      this._populateCreatedBy = true;
    }
    return this;
  }

  async execute() {
    const sql = `
      SELECT
        j.*,
        u.id AS user_id,
        u.name AS user_name,
        u.email AS user_email
      FROM jobs j
      LEFT JOIN users u ON j.created_by = u.id
      WHERE j.id = $1
      LIMIT 1
    `;

    const res = await query(sql, [this.id]);
    if (res.rows.length === 0) return null;

    const row = res.rows[0];
    let createdBy = row.created_by;
    if (this._populateCreatedBy && row.user_id) {
      createdBy = {
        _id: row.user_id,
        id: row.user_id,
        name: row.user_name,
        email: row.user_email,
      };
    }
    return new JobDoc(row, createdBy);
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
}

function parseJobFilter(filter = {}) {
  const where = [];
  const params = [];

  if (filter.status) {
    params.push(filter.status);
    where.push(`j.status = $${params.length}`);
  }

  if (filter.location && filter.location.$regex) {
    params.push(`%${filter.location.$regex}%`);
    where.push(`j.location ILIKE $${params.length}`);
  } else if (filter.location && typeof filter.location === 'string') {
    params.push(`%${filter.location}%`);
    where.push(`j.location ILIKE $${params.length}`);
  }

  if (filter.employmentType) {
    params.push(filter.employmentType);
    where.push(`j.employment_type = $${params.length}`);
  }

  if (filter['eligibility.departments']) {
    const targetDept = filter['eligibility.departments'].$in
      ? filter['eligibility.departments'].$in.find((d) => d !== 'All')
      : null;

    if (targetDept) {
      params.push(targetDept);
      where.push(
        `(j.eligibility->'departments' @> '["All"]'::jsonb OR j.eligibility->'departments' @> to_jsonb(ARRAY[$${params.length}::text]) OR jsonb_array_length(COALESCE(j.eligibility->'departments', '[]'::jsonb)) = 0)`
      );
    }
  }

  if (filter.skills && filter.skills.$in) {
    // Array of regexes or strings
    const skillPatterns = filter.skills.$in.map((s) => (s instanceof RegExp ? s.source : s));
    const skillClauses = skillPatterns.map((pat) => {
      params.push(`%${pat}%`);
      return `j.skills::text ILIKE $${params.length}`;
    });
    if (skillClauses.length > 0) {
      where.push(`(${skillClauses.join(' OR ')})`);
    }
  }

  if (filter.$or && Array.isArray(filter.$or)) {
    const orClauses = [];
    for (const cond of filter.$or) {
      if (cond.title && cond.title.$regex) {
        params.push(`%${cond.title.$regex}%`);
        orClauses.push(`j.title ILIKE $${params.length}`);
      } else if (cond.company && cond.company.$regex) {
        params.push(`%${cond.company.$regex}%`);
        orClauses.push(`j.company ILIKE $${params.length}`);
      } else if (cond.description && cond.description.$regex) {
        params.push(`%${cond.description.$regex}%`);
        orClauses.push(`j.description ILIKE $${params.length}`);
      }
    }
    if (orClauses.length > 0) {
      where.push(`(${orClauses.join(' OR ')})`);
    }
  }

  return { where, params };
}

export const Job = {
  async create(jobData) {
    if (Array.isArray(jobData)) {
      return await Promise.all(jobData.map((j) => this.create(j)));
    }
    const sql = `
      INSERT INTO jobs (
        title,
        company,
        description,
        location,
        employment_type,
        skills,
        eligibility,
        salary,
        deadline,
        status,
        created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `;

    const values = [
      jobData.title,
      jobData.company,
      jobData.description,
      jobData.location,
      jobData.employmentType || 'Full-time',
      JSON.stringify(jobData.skills || []),
      JSON.stringify(jobData.eligibility || { minCgpa: 0, departments: [] }),
      jobData.salary,
      jobData.deadline,
      jobData.status || 'OPEN',
      jobData.createdBy || null,
    ];

    const res = await query(sql, values);
    return new JobDoc(res.rows[0]);
  },

  findById(id) {
    if (!id) return new SingleJobQueryBuilder('00000000-0000-0000-0000-000000000000');
    return new SingleJobQueryBuilder(id);
  },

  find(filter = {}) {
    const { where, params } = parseJobFilter(filter);
    return new JobQueryBuilder(where, params);
  },

  async countDocuments(filter = {}) {
    const { where, params } = parseJobFilter(filter);
    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const res = await query(`SELECT COUNT(*)::int AS count FROM jobs j ${whereClause}`, params);
    return res.rows[0].count;
  },

  async deleteMany(filter = {}) {
    const where = [];
    const params = [];
    if (filter.id || filter._id) {
      params.push(filter.id || filter._id);
      where.push(`id = $${params.length}`);
    }
    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    return await query(`DELETE FROM jobs ${whereClause}`, params);
  },
};
