import { query } from '../config/db.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLL_REGEX = /^[A-Za-z0-9_-]{3,50}$/;

function mapRosterRow(row) {
  const isRegistered = Boolean(row.user_id);
  return {
    id: row.id,
    rollNumber: row.roll_number,
    studentName: row.student_name,
    email: row.email,
    department: row.department,
    departmentId: row.department_id,
    departmentCode: row.department_code || '',
    graduationYear: Number(row.graduation_year),
    section: row.section || '',
    cgpa: row.cgpa !== null && row.cgpa !== undefined ? Number(row.cgpa) : null,
    isRegistered,
    account: isRegistered
      ? {
          id: row.user_id,
          name: row.user_name,
          email: row.user_email,
          cgpa: row.user_cgpa !== null ? Number(row.user_cgpa) : null,
          hasResume: Boolean(row.user_resume && row.user_resume.filename),
          registeredAt: row.user_created_at,
          applicationsCount: row.applications_count || 0,
        }
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const Roster = {
  async resolveDepartmentMap() {
    const res = await query('SELECT id, name, code FROM departments');
    const byKey = new Map();
    for (const d of res.rows) {
      byKey.set(d.name.trim().toLowerCase(), d);
      byKey.set(d.code.trim().toLowerCase(), d);
      if (d.code.toUpperCase() === 'EEE') {
        byKey.set('ee', d);
      }
    }
    return byKey;
  },

  async findWithRegistration({
    department = null,
    search = '',
    section = '',
    graduationYear = '',
    status = 'all',
    minCgpa = '',
    page = 1,
    limit = 15,
  } = {}) {
    const where = [];
    const params = [];

    if (department && department !== 'All') {
      params.push(department.trim());
      where.push(`LOWER(TRIM(r.department)) = LOWER(TRIM($${params.length}))`);
    }

    if (section && section !== 'All') {
      params.push(section.trim());
      where.push(`UPPER(TRIM(r.section)) = UPPER(TRIM($${params.length}))`);
    }

    if (graduationYear && graduationYear !== 'All') {
      params.push(Number(graduationYear));
      where.push(`r.graduation_year = $${params.length}`);
    }

    if (minCgpa !== '' && minCgpa !== null && minCgpa !== undefined) {
      params.push(Number(minCgpa));
      where.push(`COALESCE(u.cgpa, r.cgpa, 0) >= $${params.length}`);
    }

    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      const p = `$${params.length}`;
      where.push(`(r.student_name ILIKE ${p} OR r.roll_number ILIKE ${p} OR r.email ILIKE ${p})`);
    }

    if (status === 'registered') {
      where.push('u.id IS NOT NULL');
    } else if (status === 'unregistered') {
      where.push('u.id IS NULL');
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const baseJoin = `
      FROM department_roster r
      LEFT JOIN departments d ON r.department_id = d.id
      LEFT JOIN users u
        ON LOWER(TRIM(u.roll_number)) = LOWER(TRIM(r.roll_number))
        AND u.role = 'STUDENT'
        AND u.roll_number != ''
    `;

    const countRes = await query(`SELECT COUNT(*)::int AS total ${baseJoin} ${whereSql}`, params);
    const total = countRes.rows[0]?.total || 0;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(200, parseInt(limit, 10) || 15));
    const offset = (pageNum - 1) * limitNum;

    const dataParams = [...params, limitNum, offset];
    const dataSql = `
      SELECT
        r.*,
        d.code AS department_code,
        u.id AS user_id,
        u.name AS user_name,
        u.email AS user_email,
        u.cgpa AS user_cgpa,
        u.resume AS user_resume,
        u.created_at AS user_created_at,
        (SELECT COUNT(*)::int FROM applications a WHERE a.student_id = u.id) AS applications_count
      ${baseJoin}
      ${whereSql}
      ORDER BY r.graduation_year DESC, r.section ASC, r.roll_number ASC
      LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `;

    const rowsRes = await query(dataSql, dataParams);

    return {
      records: rowsRes.rows.map(mapRosterRow),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    };
  },

  async getFilterOptions(department = null) {
    const params = [];
    let where = '';
    if (department && department !== 'All') {
      params.push(department.trim());
      where = `WHERE LOWER(TRIM(department)) = LOWER(TRIM($1))`;
    }

    const [sectionsRes, batchesRes] = await Promise.all([
      query(
        `SELECT DISTINCT section FROM department_roster ${where ? `${where} AND` : 'WHERE'} section != '' ORDER BY section ASC`,
        params
      ),
      query(
        `SELECT DISTINCT graduation_year FROM department_roster ${where} ORDER BY graduation_year DESC`,
        params
      ),
    ]);

    return {
      sections: sectionsRes.rows.map((r) => r.section),
      batches: batchesRes.rows.map((r) => Number(r.graduation_year)),
    };
  },

  async getRegistrationStats(department = null) {
    const params = [];
    let where = '';
    if (department && department !== 'All') {
      params.push(department.trim());
      where = `WHERE LOWER(TRIM(r.department)) = LOWER(TRIM($1))`;
    }

    const summaryRes = await query(
      `SELECT
        COUNT(r.id)::int AS total_roster,
        COUNT(u.id)::int AS registered_count,
        COUNT(CASE WHEN u.id IS NULL THEN 1 END)::int AS unregistered_count
       FROM department_roster r
       LEFT JOIN users u
         ON LOWER(TRIM(u.roll_number)) = LOWER(TRIM(r.roll_number))
         AND u.role = 'STUDENT'
         AND u.roll_number != ''
       ${where}`,
      params
    );

    const row = summaryRes.rows[0] || {};
    const totalRoster = row.total_roster || 0;
    const registeredCount = row.registered_count || 0;
    const unregisteredCount = row.unregistered_count || 0;
    const registrationPercentage =
      totalRoster > 0 ? Math.round((registeredCount / totalRoster) * 1000) / 10 : 0;

    let byDepartment = [];
    if (!department || department === 'All') {
      const deptRes = await query(`
        SELECT
          d.id AS department_id,
          d.name AS department,
          d.code AS department_code,
          COUNT(r.id)::int AS total_roster,
          COUNT(u.id)::int AS registered_count,
          COUNT(CASE WHEN r.id IS NOT NULL AND u.id IS NULL THEN 1 END)::int AS unregistered_count
        FROM departments d
        LEFT JOIN department_roster r ON r.department_id = d.id
        LEFT JOIN users u
          ON LOWER(TRIM(u.roll_number)) = LOWER(TRIM(r.roll_number))
          AND u.role = 'STUDENT'
          AND u.roll_number != ''
        GROUP BY d.id, d.name, d.code
        ORDER BY d.name ASC
      `);
      byDepartment = deptRes.rows.map((d) => ({
        departmentId: d.department_id,
        department: d.department,
        departmentCode: d.department_code,
        totalRoster: d.total_roster || 0,
        registeredCount: d.registered_count || 0,
        unregisteredCount: d.unregistered_count || 0,
        registrationPercentage:
          d.total_roster > 0
            ? Math.round((d.registered_count / d.total_roster) * 1000) / 10
            : 0,
      }));
    }

    return {
      totalRoster,
      registeredCount,
      unregisteredCount,
      registrationPercentage,
      byDepartment,
    };
  },

  async validateImportRows(rawRows, { forcedDepartment = null } = {}) {
    if (!Array.isArray(rawRows) || rawRows.length === 0) {
      return {
        validRows: [],
        errors: [{ row: 0, message: 'No data rows found in CSV' }],
        preview: [],
        summary: { total: 0, newCount: 0, updateCount: 0, duplicateCount: 0, errorCount: 1 },
      };
    }

    const deptMap = await this.resolveDepartmentMap();
    const existingRes = await query('SELECT LOWER(TRIM(roll_number)) AS roll_key FROM department_roster');
    const existingRolls = new Set(existingRes.rows.map((r) => r.roll_key));

    const seenInFile = new Set();
    const validRows = [];
    const errors = [];
    const preview = [];
    let newCount = 0;
    let updateCount = 0;
    let duplicateCount = 0;

    rawRows.forEach((raw, idx) => {
      const rowNum = raw._rowNumber || idx + 2;
      const rollNumber = String(raw.roll_number || raw.rollNumber || '').trim();
      const studentName = String(raw.student_name || raw.studentName || raw.name || '').trim();
      const email = String(raw.email || '').trim().toLowerCase();
      const deptInput = String(raw.department || '').trim();
      const gradYearRaw = String(raw.graduation_year || raw.graduationYear || '').trim();
      const section = String(raw.section || '').trim();
      const cgpaRaw = raw.cgpa !== undefined && raw.cgpa !== null ? String(raw.cgpa).trim() : '';

      const rowErrors = [];

      if (!rollNumber || !ROLL_REGEX.test(rollNumber)) {
        rowErrors.push('Invalid or missing roll_number');
      }
      if (!studentName) {
        rowErrors.push('Missing student_name');
      }
      if (!email || !EMAIL_REGEX.test(email)) {
        rowErrors.push('Invalid or missing email');
      }

      const resolvedDept = deptInput ? deptMap.get(deptInput.toLowerCase()) : null;
      if (!deptInput || !resolvedDept) {
        rowErrors.push(`Unknown department '${deptInput || ''}'`);
      } else if (
        forcedDepartment &&
        resolvedDept.name.toLowerCase() !== forcedDepartment.trim().toLowerCase()
      ) {
        rowErrors.push(
          `Department '${resolvedDept.name}' is outside your assigned department (${forcedDepartment})`
        );
      }

      const graduationYear = parseInt(gradYearRaw, 10);
      if (!gradYearRaw || Number.isNaN(graduationYear) || graduationYear < 2000 || graduationYear > 2040) {
        rowErrors.push('Invalid graduation_year');
      }

      if (!section) {
        rowErrors.push('Missing section');
      }

      let cgpa = null;
      if (cgpaRaw !== '') {
        const parsedCgpa = Number(cgpaRaw);
        if (Number.isNaN(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
          rowErrors.push('CGPA must be between 0 and 10');
        } else {
          cgpa = parsedCgpa;
        }
      }

      const rollKey = rollNumber.toLowerCase();
      let isDuplicate = false;
      if (rollKey && seenInFile.has(rollKey)) {
        isDuplicate = true;
        duplicateCount += 1;
        rowErrors.push(`Duplicate roll_number '${rollNumber}' in CSV`);
      } else if (rollKey) {
        seenInFile.add(rollKey);
      }

      if (rowErrors.length > 0) {
        errors.push({
          row: rowNum,
          rollNumber,
          message: rowErrors.join('; '),
        });
        preview.push({
          row: rowNum,
          rollNumber,
          studentName,
          email,
          department: resolvedDept ? resolvedDept.name : deptInput,
          graduationYear: gradYearRaw,
          section,
          cgpa,
          status: isDuplicate ? 'DUPLICATE' : 'ERROR',
          error: rowErrors.join('; '),
        });
        return;
      }

      const isUpdate = existingRolls.has(rollKey);
      if (isUpdate) updateCount += 1;
      else newCount += 1;

      const cleanRow = {
        rollNumber,
        studentName,
        email,
        department: resolvedDept.name,
        departmentId: resolvedDept.id,
        graduationYear,
        section,
        cgpa,
      };
      validRows.push(cleanRow);
      preview.push({
        row: rowNum,
        ...cleanRow,
        status: isUpdate ? 'UPDATE' : 'NEW',
        error: null,
      });
    });

    return {
      validRows,
      errors,
      preview,
      summary: {
        total: rawRows.length,
        validCount: validRows.length,
        newCount,
        updateCount,
        duplicateCount,
        errorCount: errors.length,
      },
    };
  },

  async upsertBatch(validRows, actorId = null) {
    let inserted = 0;
    let updated = 0;

    for (const row of validRows) {
      const res = await query(
        `INSERT INTO department_roster (
          roll_number, student_name, email, department, department_id, graduation_year, section, cgpa, added_by
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (roll_number) DO UPDATE SET
          student_name = EXCLUDED.student_name,
          email = EXCLUDED.email,
          department = EXCLUDED.department,
          department_id = EXCLUDED.department_id,
          graduation_year = EXCLUDED.graduation_year,
          section = EXCLUDED.section,
          cgpa = COALESCE(EXCLUDED.cgpa, department_roster.cgpa),
          updated_at = NOW()
        RETURNING (xmax = 0) AS is_insert`,
        [
          row.rollNumber,
          row.studentName,
          row.email,
          row.department,
          row.departmentId,
          row.graduationYear,
          row.section,
          row.cgpa,
          actorId,
        ]
      );
      if (res.rows[0]?.is_insert) inserted += 1;
      else updated += 1;
    }

    return { inserted, updated };
  },

  async findByIds(ids, departmentScope = null) {
    if (!Array.isArray(ids) || ids.length === 0) return [];
    const params = [ids];
    let deptFilter = '';
    if (departmentScope) {
      params.push(departmentScope.trim());
      deptFilter = `AND LOWER(TRIM(r.department)) = LOWER(TRIM($2))`;
    }
    const res = await query(
      `SELECT
        r.*,
        u.id AS user_id
       FROM department_roster r
       LEFT JOIN users u
         ON LOWER(TRIM(u.roll_number)) = LOWER(TRIM(r.roll_number))
         AND u.role = 'STUDENT'
         AND u.roll_number != ''
       WHERE r.id = ANY($1::uuid[]) ${deptFilter}`,
      params
    );
    return res.rows.map(mapRosterRow);
  },
};
