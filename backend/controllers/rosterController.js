import { Roster } from '../models/Roster.js';
import { AuditLog } from '../models/AuditLog.js';
import { emailService } from '../services/emailService.js';

const REQUIRED_HEADERS = [
  'roll_number',
  'student_name',
  'email',
  'department',
  'graduation_year',
  'section',
];

function parseCsvText(csvText) {
  if (!csvText || typeof csvText !== 'string') {
    return { error: 'CSV content is empty' };
  }

  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { error: 'CSV must contain a header row and at least one data row' };
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const missingHeaders = REQUIRED_HEADERS.filter((req) => !headers.includes(req));
  if (missingHeaders.length > 0) {
    return {
      error: `Missing required CSV columns: ${missingHeaders.join(', ')}`,
    };
  }

  const rows = [];
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i];
    // Skip repeated header rows when multi-department CSVs are concatenated
    if (line.toLowerCase().replace(/\s+/g, '') === lines[0].toLowerCase().replace(/\s+/g, '')) {
      continue;
    }
    const values = line.split(',').map((v) => v.trim());
    const obj = { _rowNumber: i + 1 };
    headers.forEach((h, idx) => {
      obj[h] = values[idx] !== undefined ? values[idx] : '';
    });
    rows.push(obj);
  }

  if (rows.length === 0) {
    return { error: 'No student rows found in CSV' };
  }

  return { rows };
}

export const getSampleCsv = (req, res) => {
  const sample = [
    'roll_number,student_name,email,department,graduation_year,section,cgpa',
    '23A91A6201,Esha R,23A91A6201@aec.edu.in,CSE,2027,A,8.7',
    '23A91A6101,Hitesh Patel,23A91A6101@aec.edu.in,AIML,2027,A,8.4',
    '23A91A6401,Pooja Singh,23A91A6401@aec.edu.in,IT,2027,A,',
  ].join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="student-roster-sample.csv"');
  return res.status(200).send(sample);
};

export const getRosterList = async (req, res) => {
  try {
    const {
      department,
      search = '',
      section = 'All',
      graduationYear = 'All',
      status = 'all',
      minCgpa = '',
      page = 1,
      limit = 15,
    } = req.query;

    // Enforce department isolation for DEPARTMENT_ADMIN
    const effectiveDepartment = req.departmentScope || department || 'All';

    const [result, stats, filters] = await Promise.all([
      Roster.findWithRegistration({
        department: effectiveDepartment,
        search,
        section,
        graduationYear,
        status,
        minCgpa,
        page,
        limit,
      }),
      Roster.getRegistrationStats(effectiveDepartment),
      Roster.getFilterOptions(effectiveDepartment),
    ]);

    return res.status(200).json({
      success: true,
      department: req.departmentScope || effectiveDepartment,
      data: result.records,
      pagination: result.pagination,
      stats,
      filters,
    });
  } catch (error) {
    console.error('[GetRosterList Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch student roster',
    });
  }
};

export const getRosterStats = async (req, res) => {
  try {
    const effectiveDepartment = req.departmentScope || req.query.department || 'All';
    const stats = await Roster.getRegistrationStats(effectiveDepartment);
    return res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error('[GetRosterStats Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to calculate registration statistics',
    });
  }
};

export const previewRosterImport = async (req, res) => {
  try {
    const { csvText, rows: jsonRows } = req.body;
    let parsedRows = jsonRows;

    if (csvText !== undefined) {
      const parsed = parseCsvText(csvText);
      if (parsed.error) {
        return res.status(400).json({
          success: false,
          message: parsed.error,
        });
      }
      parsedRows = parsed.rows;
    }

    const validation = await Roster.validateImportRows(parsedRows, {
      forcedDepartment: req.departmentScope || null,
    });

    return res.status(200).json({
      success: true,
      data: {
        summary: validation.summary,
        errors: validation.errors,
        preview: validation.preview.slice(0, 100),
        totalPreviewRows: validation.preview.length,
      },
    });
  } catch (error) {
    console.error('[PreviewRosterImport Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to preview CSV import',
    });
  }
};

export const importRoster = async (req, res) => {
  try {
    const { csvText, rows: jsonRows, skipInvalid = false } = req.body;
    let parsedRows = jsonRows;

    if (csvText !== undefined) {
      const parsed = parseCsvText(csvText);
      if (parsed.error) {
        return res.status(400).json({
          success: false,
          message: parsed.error,
        });
      }
      parsedRows = parsed.rows;
    }

    const validation = await Roster.validateImportRows(parsedRows, {
      forcedDepartment: req.departmentScope || null,
    });

    if (validation.errors.length > 0 && !skipInvalid) {
      return res.status(400).json({
        success: false,
        message: `Import rejected due to ${validation.errors.length} validation error(s). Fix errors or choose skip invalid rows.`,
        errors: validation.errors,
        summary: validation.summary,
      });
    }

    if (validation.validRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid rows to import',
        errors: validation.errors,
      });
    }

    const result = await Roster.upsertBatch(validation.validRows, req.user._id);

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'IMPORT_ROSTER',
      targetType: 'ROSTER',
      department: req.departmentScope || 'ALL',
      details: {
        inserted: result.inserted,
        updated: result.updated,
        skippedErrors: validation.errors.length,
      },
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: `Import complete: ${result.inserted} added, ${result.updated} updated`,
      data: {
        inserted: result.inserted,
        updated: result.updated,
        errorCount: validation.errors.length,
        errors: validation.errors,
      },
    });
  } catch (error) {
    console.error('[ImportRoster Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to import student roster',
    });
  }
};

export const exportRosterCsv = async (req, res) => {
  try {
    const {
      department,
      search = '',
      section = 'All',
      graduationYear = 'All',
      status = 'all',
      minCgpa = '',
    } = req.query;

    const effectiveDepartment = req.departmentScope || department || 'All';

    const result = await Roster.findWithRegistration({
      department: effectiveDepartment,
      search,
      section,
      graduationYear,
      status,
      minCgpa,
      page: 1,
      limit: 5000,
    });

    const header = 'roll_number,student_name,email,department,graduation_year,section,cgpa,registration_status';
    const lines = result.records.map((r) => {
      const cgpaVal = r.account?.cgpa ?? r.cgpa ?? '';
      const regStatus = r.isRegistered ? 'Registered' : 'Not Registered';
      return [
        r.rollNumber,
        `"${String(r.studentName).replace(/"/g, '""')}"`,
        r.email,
        `"${String(r.department).replace(/"/g, '""')}"`,
        r.graduationYear,
        r.section,
        cgpaVal,
        regStatus,
      ].join(',');
    });

    const csv = [header, ...lines].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="student-roster-export.csv"');
    return res.status(200).send(csv);
  } catch (error) {
    console.error('[ExportRosterCsv Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to export roster CSV',
    });
  }
};

export const sendRegistrationReminders = async (req, res) => {
  try {
    const { rosterIds } = req.body;
    if (!Array.isArray(rosterIds) || rosterIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one unregistered student',
      });
    }

    const students = await Roster.findByIds(rosterIds, req.departmentScope || null);
    const unregistered = students.filter((s) => !s.isRegistered);

    if (unregistered.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No eligible unregistered students found in your selection',
      });
    }

    for (const student of unregistered) {
      emailService.sendRegistrationReminderEmail(student);
    }

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'SEND_REGISTRATION_REMINDERS',
      targetType: 'ROSTER',
      department: req.departmentScope || 'ALL',
      details: { count: unregistered.length },
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: `Registration reminder sent to ${unregistered.length} unregistered student(s)`,
      count: unregistered.length,
    });
  } catch (error) {
    console.error('[SendRegistrationReminders Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to send registration reminders',
    });
  }
};
