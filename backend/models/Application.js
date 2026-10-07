import { query } from '../config/db.js';

export class ApplicationDoc {
  constructor(row, populatedStudent = null, populatedJob = null) {
    this._id = row.id;
    this.id = row.id;
    this.studentId = populatedStudent || row.student_id;
    this.jobId = populatedJob || row.job_id;
    this.resume = row.resume || {};
    this.status = row.status || 'Applied';
    this.statusHistory = Array.isArray(row.status_history) ? row.status_history : [];
    this.appliedAt = row.applied_at;
    this.createdAt = row.created_at;
    this.updatedAt = row.updated_at;
  }

  async save() {
    const sql = `
      UPDATE applications
      SET
        status = $1,
        status_history = $2,
        updated_at = NOW()
      WHERE id = $3
      RETURNING *
    `;

    const values = [
      this.status,
      JSON.stringify(this.statusHistory || []),
      this.id,
    ];

    const res = await query(sql, values);
    if (res.rows.length === 0) {
      throw new Error('Application not found during save');
    }
    const row = res.rows[0];
    this.status = row.status;
    this.statusHistory = row.status_history;
    this.updatedAt = row.updated_at;
    return this;
  }

  toObject() {
    return {
      _id: this._id,
      id: this.id,
      studentId: this.studentId,
      jobId: this.jobId,
      resume: this.resume,
      status: this.status,
      statusHistory: this.statusHistory,
      appliedAt: this.appliedAt,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

class ApplicationQueryBuilder {
  constructor(whereConditions = [], params = []) {
    this.whereConditions = whereConditions;
    this.params = params;
    this._sort = 'a.applied_at DESC';
    this._skip = 0;
    this._limit = null;
    this._populateStudent = false;
    this._populateJob = false;
    this._selectedFields = null;
  }

  populate(field, subfields) {
    if (field === 'studentId') {
      this._populateStudent = true;
    }
    if (field === 'jobId') {
      this._populateJob = true;
    }
    return this;
  }

  select(fields) {
    this._selectedFields = fields;
    return this;
  }

  sort(sortObj) {
    if (typeof sortObj === 'object') {
      const parts = [];
      for (const [key, val] of Object.entries(sortObj)) {
        const col = key === 'appliedAt' ? 'a.applied_at' : `a.${key}`;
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
        a.*,
        u.id AS student_uuid,
        u.name AS student_name,
        u.email AS student_email,
        u.phone AS student_phone,
        u.college AS student_college,
        u.department AS student_department,
        u.roll_number AS student_roll_number,
        u.graduation_year AS student_graduation_year,
        u.cgpa AS student_cgpa,
        u.skills AS student_skills,
        u.resume AS student_resume,
        j.id AS job_uuid,
        j.title AS job_title,
        j.company AS job_company,
        j.description AS job_description,
        j.location AS job_location,
        j.employment_type AS job_employment_type,
        j.skills AS job_skills,
        j.eligibility AS job_eligibility,
        j.salary AS job_salary,
        j.deadline AS job_deadline,
        j.status AS job_status
      FROM applications a
      LEFT JOIN users u ON a.student_id = u.id
      LEFT JOIN jobs j ON a.job_id = j.id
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
      let student = row.student_id;
      if (this._populateStudent && row.student_uuid) {
        student = {
          _id: row.student_uuid,
          id: row.student_uuid,
          name: row.student_name,
          email: row.student_email,
          phone: row.student_phone,
          college: row.student_college,
          department: row.student_department,
          rollNumber: row.student_roll_number,
          graduationYear: row.student_graduation_year,
          cgpa: Number(row.student_cgpa || 0),
          skills: Array.isArray(row.student_skills) ? row.student_skills : [],
          resume: row.student_resume || {},
        };
      }

      let job = row.job_id;
      if (this._populateJob && row.job_uuid) {
        job = {
          _id: row.job_uuid,
          id: row.job_uuid,
          title: row.job_title,
          company: row.job_company,
          description: row.job_description,
          location: row.job_location,
          employmentType: row.job_employment_type,
          skills: Array.isArray(row.job_skills) ? row.job_skills : [],
          eligibility: row.job_eligibility,
          salary: row.job_salary,
          deadline: row.job_deadline,
          status: row.job_status,
        };
      }

      return new ApplicationDoc(row, student, job);
    });
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
}

class SingleAppQueryBuilder {
  constructor(whereConditions = [], params = []) {
    this.whereConditions = whereConditions;
    this.params = params;
    this._populateStudent = false;
    this._populateJob = false;
  }

  populate(field, subfields) {
    if (field === 'studentId') {
      this._populateStudent = true;
    }
    if (field === 'jobId') {
      this._populateJob = true;
    }
    return this;
  }

  async execute() {
    let sql = `
      SELECT
        a.*,
        u.id AS student_uuid,
        u.name AS student_name,
        u.email AS student_email,
        u.phone AS student_phone,
        u.college AS student_college,
        u.department AS student_department,
        u.roll_number AS student_roll_number,
        u.graduation_year AS student_graduation_year,
        u.cgpa AS student_cgpa,
        u.skills AS student_skills,
        u.resume AS student_resume,
        j.id AS job_uuid,
        j.title AS job_title,
        j.company AS job_company,
        j.description AS job_description,
        j.location AS job_location,
        j.employment_type AS job_employment_type,
        j.skills AS job_skills,
        j.eligibility AS job_eligibility,
        j.salary AS job_salary,
        j.deadline AS job_deadline,
        j.status AS job_status
      FROM applications a
      LEFT JOIN users u ON a.student_id = u.id
      LEFT JOIN jobs j ON a.job_id = j.id
    `;

    if (this.whereConditions.length > 0) {
      sql += ' WHERE ' + this.whereConditions.join(' AND ');
    }
    sql += ' LIMIT 1';

    const res = await query(sql, this.params);
    if (res.rows.length === 0) return null;

    const row = res.rows[0];

    let student = row.student_id;
    if (this._populateStudent && row.student_uuid) {
      student = {
        _id: row.student_uuid,
        id: row.student_uuid,
        name: row.student_name,
        email: row.student_email,
        phone: row.student_phone,
        college: row.student_college,
        department: row.student_department,
        rollNumber: row.student_roll_number,
        graduationYear: row.student_graduation_year,
        cgpa: Number(row.student_cgpa || 0),
        skills: Array.isArray(row.student_skills) ? row.student_skills : [],
        resume: row.student_resume || {},
      };
    }

    let job = row.job_id;
    if (this._populateJob && row.job_uuid) {
      job = {
        _id: row.job_uuid,
        id: row.job_uuid,
        title: row.job_title,
        company: row.job_company,
        description: row.job_description,
        location: row.job_location,
        employmentType: row.job_employment_type,
        skills: Array.isArray(row.job_skills) ? row.job_skills : [],
        eligibility: row.job_eligibility,
        salary: row.job_salary,
        deadline: row.job_deadline,
        status: row.job_status,
      };
    }

    return new ApplicationDoc(row, student, job);
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
}

export const Application = {
  async create(appData) {
    if (Array.isArray(appData)) {
      return await Promise.all(appData.map((a) => this.create(a)));
    }
    const sql = `
      INSERT INTO applications (
        student_id,
        job_id,
        resume,
        status,
        status_history,
        applied_at
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;

    const values = [
      appData.studentId,
      appData.jobId,
      JSON.stringify(appData.resume || {}),
      appData.status || 'Applied',
      JSON.stringify(appData.statusHistory || []),
      appData.appliedAt || new Date(),
    ];

    try {
      const res = await query(sql, values);
      return new ApplicationDoc(res.rows[0]);
    } catch (err) {
      // Translate Postgres unique constraint violation code (23505) to Mongo duplicate error code (11000)
      if (err.code === '23505') {
        const dupError = new Error('Duplicate application: Already applied');
        dupError.code = 11000;
        throw dupError;
      }
      throw err;
    }
  },

  findOne(conditions = {}) {
    const where = [];
    const params = [];

    if (conditions.studentId) {
      params.push(conditions.studentId);
      where.push(`a.student_id = $${params.length}`);
    }
    if (conditions.jobId) {
      params.push(conditions.jobId);
      where.push(`a.job_id = $${params.length}`);
    }
    if (conditions.id || conditions._id) {
      params.push(conditions.id || conditions._id);
      where.push(`a.id = $${params.length}`);
    }

    return new SingleAppQueryBuilder(where, params);
  },

  findById(id) {
    if (!id) return new SingleAppQueryBuilder(['1=0'], []);
    return new SingleAppQueryBuilder(['a.id = $1'], [id]);
  },

  find(conditions = {}) {
    const where = [];
    const params = [];

    if (conditions.studentId) {
      params.push(conditions.studentId);
      where.push(`a.student_id = $${params.length}`);
    }
    if (conditions.jobId) {
      params.push(conditions.jobId);
      where.push(`a.job_id = $${params.length}`);
    }
    if (conditions.status) {
      params.push(conditions.status);
      where.push(`a.status = $${params.length}`);
    }

    return new ApplicationQueryBuilder(where, params);
  },

  async countDocuments(conditions = {}) {
    const where = [];
    const params = [];

    if (conditions.status) {
      params.push(conditions.status);
      where.push(`status = $${params.length}`);
    }
    if (conditions.studentId) {
      params.push(conditions.studentId);
      where.push(`student_id = $${params.length}`);
    }
    if (conditions.jobId) {
      params.push(conditions.jobId);
      where.push(`job_id = $${params.length}`);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const res = await query(`SELECT COUNT(*)::int AS count FROM applications ${whereClause}`, params);
    return res.rows[0].count;
  },

  async deleteMany(conditions = {}) {
    const where = [];
    const params = [];

    if (conditions.jobId) {
      params.push(conditions.jobId);
      where.push(`job_id = $${params.length}`);
    }
    if (conditions.studentId) {
      params.push(conditions.studentId);
      where.push(`student_id = $${params.length}`);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    return await query(`DELETE FROM applications ${whereClause}`, params);
  },

  async aggregate(pipeline = []) {
    // Aggregation for status counts: [{ $group: { _id: '$status', count: { $sum: 1 } } }]
    const sql = `
      SELECT status AS "_id", COUNT(*)::int AS "count"
      FROM applications
      GROUP BY status
    `;
    const res = await query(sql);
    return res.rows;
  },
};
