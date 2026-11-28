import nodemailer from 'nodemailer';

// Configure transporter
let transporter = null;

const initializeTransporter = async () => {
  try {
    if (process.env.SMTP_USER && process.env.SMTP_PASS) {
      transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: Number(process.env.SMTP_PORT) || 587,
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    } else {
      // In development or if no credentials provided, create ethereal test account or mock logger
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
      console.log(`[EmailService] Initialized Ethereal test mailer for ${testAccount.user}`);
    }
  } catch (err) {
    console.warn('[EmailService] Email transporter fallback mode active:', err.message);
  }
};

initializeTransporter();

// Helper to safely send email asynchronously
const sendMailAsync = async ({ to, subject, html }) => {
  // Fire-and-forget: do not block caller
  setImmediate(async () => {
    try {
      if (!transporter) {
        await initializeTransporter();
      }
      if (!transporter) {
        console.log(`[Email Mock Log] To: ${to} | Subject: ${subject}`);
        return;
      }
      const info = await transporter.sendMail({
        from: process.env.SMTP_FROM || '"Placement Portal" <no-reply@university.edu>',
        to,
        subject,
        html,
      });
      console.log(`[EmailService] Email sent to ${to} (${subject}): MessageID: ${info.messageId}`);
      if (nodemailer.getTestMessageUrl(info)) {
        console.log(`[EmailService] Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
      }
    } catch (error) {
      console.error(`[EmailService Error] Failed to send email to ${to}:`, error.message);
    }
  });
};

export const sendMailStrict = async ({ to, subject, html }) => {
  if (!transporter) {
    await initializeTransporter();
  }
  if (!transporter) {
    throw new Error('Email transporter is not initialized');
  }
  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM || '"Placement Portal" <no-reply@university.edu>',
    to,
    subject,
    html,
  });
  const previewUrl = nodemailer.getTestMessageUrl(info) || null;
  if (previewUrl) {
    console.log(`[EmailService] Preview URL (${to}): ${previewUrl}`);
  }
  return { messageId: info.messageId, previewUrl };
};

export const buildInterviewEmailHtml = ({
  studentName,
  company,
  jobTitle,
  roundName,
  roundType,
  scheduledAt,
  durationMinutes = 60,
  venue = '',
  prepTopics = [],
  instructions = '',
  roundId = '',
  heading = 'Interview Schedule Notification',
  bannerColor = '#4f46e5',
  introText = '',
  extraNote = '',
}) => {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const targetUrl = roundId ? `${clientUrl}/interviews/${roundId}` : `${clientUrl}/interviews`;
  const formattedDate = scheduledAt ? new Date(scheduledAt).toLocaleString() : 'TBD';
  const topicsHtml =
    Array.isArray(prepTopics) && prepTopics.length > 0
      ? `<p style="margin: 6px 0 0 0;"><strong>Preparation Topics:</strong> ${prepTopics.join(', ')}</p>`
      : '';
  const instructionsHtml = instructions
    ? `<p style="margin: 6px 0 0 0;"><strong>Instructions:</strong> ${instructions}</p>`
    : '';
  const locationHtml = `<p style="margin: 6px 0 0 0;"><strong>Physical Venue:</strong> ${venue || 'Campus Placement Cell'}</p>`;

  return `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background-color: ${bannerColor}; padding: 24px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 700;">${heading}</h1>
      </div>
      <div style="padding: 28px 24px; color: #334155; line-height: 1.6;">
        <h2 style="color: #0f172a; margin-top: 0;">Hi ${studentName},</h2>
        <p>${introText || `Here are the details for your upcoming interview with <strong>${company}</strong>.`}</p>
        <div style="background-color: #f8fafc; border-left: 4px solid ${bannerColor}; padding: 16px; margin: 18px 0; border-radius: 6px;">
          <p style="margin: 0;"><strong>Company:</strong> ${company}</p>
          <p style="margin: 6px 0 0 0;"><strong>Job Position:</strong> ${jobTitle}</p>
          <p style="margin: 6px 0 0 0;"><strong>Interview Round:</strong> ${roundName}${roundType ? ` (${roundType})` : ''}</p>
          <p style="margin: 6px 0 0 0;"><strong>Date & Time:</strong> ${formattedDate}</p>
          <p style="margin: 6px 0 0 0;"><strong>Duration:</strong> ${durationMinutes} minutes</p>
          <p style="margin: 6px 0 0 0;"><strong>Mode:</strong> Offline (In-Person)</p>
          ${locationHtml}
          ${topicsHtml}
          ${instructionsHtml}
        </div>
        ${extraNote ? `<p style="background-color: #eef2ff; padding: 12px; border-radius: 6px; color: #3730a3; font-weight: 600;">${extraNote}</p>` : ''}
        <div style="text-align: center; margin-top: 24px;">
          <a href="${targetUrl}" style="background-color: #4f46e5; color: #ffffff; text-decoration: none; padding: 12px 26px; border-radius: 8px; font-weight: 600; display: inline-block;">Open Student Dashboard</a>
        </div>
      </div>
      <div style="background-color: #f1f5f9; padding: 14px; text-align: center; font-size: 12px; color: #64748b;">
        &copy; ${new Date().getFullYear()} University Placement Cell. All rights reserved.
      </div>
    </div>
  `;
};

export const emailService = {
  sendWelcomeEmail: (user) => {
    const html = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
        <div style="background-color: #4f46e5; padding: 24px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 700;">Student Placement Portal</h1>
        </div>
        <div style="padding: 32px 24px; color: #334155; line-height: 1.6;">
          <h2 style="color: #0f172a; margin-top: 0;">Welcome, ${user.name}!</h2>
          <p>Your account on the Student Placement Portal has been created successfully.</p>
          <div style="background-color: #f8fafc; border-left: 4px solid #4f46e5; padding: 16px; margin: 20px 0; border-radius: 4px;">
            <p style="margin: 0;"><strong>Role:</strong> ${user.role}</p>
            <p style="margin: 6px 0 0 0;"><strong>Email:</strong> ${user.email}</p>
            ${user.department ? `<p style="margin: 6px 0 0 0;"><strong>Department:</strong> ${user.department}</p>` : ''}
          </div>
          <p>Get started by completing your profile, uploading your latest resume, and browsing active job openings.</p>
          <div style="text-align: center; margin-top: 30px;">
            <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}/login" style="background-color: #4f46e5; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 6px; font-weight: 600; display: inline-block;">Go to Dashboard</a>
          </div>
        </div>
        <div style="background-color: #f1f5f9; padding: 16px; text-align: center; font-size: 12px; color: #64748b;">
          &copy; ${new Date().getFullYear()} University Placement Cell. All rights reserved.
        </div>
      </div>
    `;
    sendMailAsync({
      to: user.email,
      subject: 'Welcome to Student Placement Portal',
      html,
    });
  },

  sendApplicationSubmittedEmail: (user, job, application) => {
    const html = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
        <div style="background-color: #4f46e5; padding: 24px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 700;">Application Received</h1>
        </div>
        <div style="padding: 32px 24px; color: #334155; line-height: 1.6;">
          <h2 style="color: #0f172a; margin-top: 0;">Hi ${user.name},</h2>
          <p>Your application for the following position has been received and logged successfully:</p>
          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="margin: 0 0 10px 0; color: #1e293b; font-size: 18px;">${job.title}</h3>
            <p style="margin: 4px 0; color: #475569;"><strong>Company:</strong> ${job.company}</p>
            <p style="margin: 4px 0; color: #475569;"><strong>Location:</strong> ${job.location}</p>
            <p style="margin: 4px 0; color: #475569;"><strong>Package:</strong> ${job.salary}</p>
            <p style="margin: 4px 0; color: #475569;"><strong>Application Status:</strong> <span style="background-color: #dbeafe; color: #1d4ed8; padding: 2px 8px; border-radius: 12px; font-weight: 600; font-size: 12px;">Applied</span></p>
          </div>
          <p>You can track the live status and updates for your application directly in your dashboard timeline.</p>
          <div style="text-align: center; margin-top: 24px;">
            <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}/applications" style="background-color: #4f46e5; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; display: inline-block;">View My Applications</a>
          </div>
        </div>
        <div style="background-color: #f1f5f9; padding: 16px; text-align: center; font-size: 12px; color: #64748b;">
          &copy; ${new Date().getFullYear()} University Placement Cell. All rights reserved.
        </div>
      </div>
    `;
    sendMailAsync({
      to: user.email,
      subject: `Application Submitted: ${job.title} at ${job.company}`,
      html,
    });
  },

  sendStatusUpdatedEmail: (user, job, newStatus, remarks = '') => {
    const statusColors = {
      'Applied': { bg: '#dbeafe', text: '#1d4ed8' },
      'Under Review': { bg: '#fef3c7', text: '#92400e' },
      'Shortlisted': { bg: '#ede9fe', text: '#6d28d9' },
      'Interview': { bg: '#cffafe', text: '#0e7490' },
      'Selected': { bg: '#dcfce7', text: '#15803d' },
      'Rejected': { bg: '#fee2e2', text: '#b91c1c' },
      'Withdrawn': { bg: '#f1f5f9', text: '#475569' },
    };

    const color = statusColors[newStatus] || { bg: '#e2e8f0', text: '#334155' };

    const html = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
        <div style="background-color: #4f46e5; padding: 24px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 700;">Application Status Update</h1>
        </div>
        <div style="padding: 32px 24px; color: #334155; line-height: 1.6;">
          <h2 style="color: #0f172a; margin-top: 0;">Hi ${user.name},</h2>
          <p>There has been an update to your application status for <strong>${job.title}</strong> at <strong>${job.company}</strong>.</p>
          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center;">
            <p style="margin: 0 0 8px 0; color: #64748b; font-size: 14px; text-transform: uppercase; font-weight: 600;">Current Status</p>
            <span style="background-color: ${color.bg}; color: ${color.text}; padding: 6px 16px; border-radius: 20px; font-weight: 700; font-size: 16px; display: inline-block;">
              ${newStatus}
            </span>
            ${remarks ? `<p style="margin: 16px 0 0 0; color: #475569; font-style: italic; background-color: #ffffff; padding: 10px; border-radius: 6px; border: 1px dashed #cbd5e1;">"${remarks}"</p>` : ''}
          </div>
          <p>Log in to your account for detailed feedback, interview instructions, or subsequent scheduling.</p>
          <div style="text-align: center; margin-top: 24px;">
            <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}/applications" style="background-color: #4f46e5; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; display: inline-block;">View Status Timeline</a>
          </div>
        </div>
        <div style="background-color: #f1f5f9; padding: 16px; text-align: center; font-size: 12px; color: #64748b;">
          &copy; ${new Date().getFullYear()} University Placement Cell. All rights reserved.
        </div>
      </div>
    `;
    sendMailAsync({
      to: user.email,
      subject: `Status Updated: ${newStatus} for ${job.title} at ${job.company}`,
      html,
    });
  },

  sendRegistrationReminderEmail: (student) => {
    const html = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background-color: #4f46e5; padding: 24px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 700;">Placement Portal Registration Reminder</h1>
        </div>
        <div style="padding: 28px 24px; color: #334155; line-height: 1.6;">
          <h2 style="color: #0f172a; margin-top: 0;">Hi ${student.studentName},</h2>
          <p>Your department (<strong>${student.department}</strong>) has added your official record to the Student Placement Tracker, but you have not created your portal account yet.</p>
          <div style="background-color: #f8fafc; border-left: 4px solid #4f46e5; padding: 14px; margin: 18px 0; border-radius: 4px;">
            <p style="margin: 0;"><strong>Roll Number:</strong> ${student.rollNumber}</p>
            <p style="margin: 6px 0 0 0;"><strong>Batch:</strong> ${student.graduationYear} ${student.section ? `(Section ${student.section})` : ''}</p>
          </div>
          <p>Please register using your college email and exact roll number so you can apply for upcoming placement drives.</p>
          <div style="text-align: center; margin-top: 24px;">
            <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}/register" style="background-color: #4f46e5; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; display: inline-block;">Register Now</a>
          </div>
        </div>
      </div>
    `;
    sendMailAsync({
      to: student.email,
      subject: `Action Required: Register on Student Placement Portal (${student.rollNumber})`,
      html,
    });
  },

  sendInterviewScheduleEmail: (student, round) => {
    const dateStr = new Date(round.scheduledAt).toLocaleString();
    const html = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background-color: #4f46e5; padding: 24px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 700;">Interview Schedule ${round.scheduleStatus}</h1>
        </div>
        <div style="padding: 28px 24px; color: #334155; line-height: 1.6;">
          <h2 style="color: #0f172a; margin-top: 0;">Hi ${student.name},</h2>
          <p>Your interview round for <strong>${round.jobTitle}</strong> at <strong>${round.company}</strong> has been <strong>${round.scheduleStatus.toLowerCase()}</strong>.</p>
          <div style="background-color: #f8fafc; border-left: 4px solid #4f46e5; padding: 14px; margin: 18px 0; border-radius: 4px;">
            <p style="margin: 0;"><strong>Round:</strong> ${round.roundName} (${round.roundType})</p>
            <p style="margin: 6px 0 0 0;"><strong>Date & Time:</strong> ${dateStr} (${round.durationMinutes} mins)</p>
            <p style="margin: 6px 0 0 0;"><strong>Mode:</strong> ${round.mode}</p>
            ${round.mode === 'Online' && round.meetingLink ? `<p style="margin: 6px 0 0 0;"><strong>Link:</strong> ${round.meetingLink}</p>` : ''}
            ${round.mode === 'Offline' && round.venue ? `<p style="margin: 6px 0 0 0;"><strong>Venue:</strong> ${round.venue}</p>` : ''}
          </div>
          <div style="text-align: center; margin-top: 24px;">
            <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}/interviews" style="background-color: #4f46e5; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; display: inline-block;">View My Interviews</a>
          </div>
        </div>
      </div>
    `;
    sendMailAsync({
      to: student.email,
      subject: `Interview ${round.scheduleStatus}: ${round.roundName} - ${round.company}`,
      html,
    });
  },
};
