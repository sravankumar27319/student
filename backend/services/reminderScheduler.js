import { query } from '../config/db.js';
import { dispatchInterviewNotification, deliverEmailWithLog } from './notificationService.js';

let schedulerHandle = null;

export async function processDueReminders({ now = new Date(), senderFn } = {}) {
  const summary = { reminders24h: 0, reminders1h: 0, retried: 0, cancelled: 0, errors: 0 };

  try {
    // 1. Cancel any pending/failed reminder logs for Cancelled or Completed rounds
    const cancelRes = await query(`
      UPDATE notification_logs nl
      SET status = 'CANCELLED', updated_at = NOW()
      FROM interview_rounds ir
      WHERE nl.round_id = ir.id
        AND nl.status IN ('PENDING', 'FAILED')
        AND ir.schedule_status IN ('Cancelled', 'Completed')
      RETURNING nl.id
    `);
    summary.cancelled = cancelRes.rowCount || 0;

    // 2. Find upcoming Published / Updated rounds within next 24h
    const nowIso = now.toISOString();
    const in24hIso = new Date(now.getTime() + 24 * 3600 * 1000).toISOString();

    const roundsRes = await query(
      `SELECT ir.*, j.title AS job_title, j.company
       FROM interview_rounds ir
       INNER JOIN jobs j ON ir.job_id = j.id
       WHERE ir.schedule_status IN ('Scheduled', 'Published', 'Updated')
         AND ir.scheduled_at > $1
         AND ir.scheduled_at <= $2`,
      [nowIso, in24hIso]
    );

    for (const r of roundsRes.rows) {
      const settings = r.reminder_settings || { remindOnPublish: true, remind24h: true, remind1h: false };
      const scheduledMs = new Date(r.scheduled_at).getTime();
      const diffMs = scheduledMs - now.getTime();
      const roundObj = {
        id: r.id,
        company: r.company,
        jobTitle: r.job_title,
        roundName: r.round_name,
        roundType: r.round_type,
        scheduledAt: r.scheduled_at,
        durationMinutes: r.duration_minutes,
        venue: r.venue,
        prepTopics: Array.isArray(r.prep_topics) ? r.prep_topics : [],
        instructions: r.instructions || '',
      };

      const partsRes = await query(
        `SELECT u.id, u.name, u.email
         FROM interview_participants ip
         INNER JOIN users u ON ip.student_id = u.id
         WHERE ip.round_id = $1`,
        [r.id]
      );

      const schedKey = new Date(r.scheduled_at).toISOString();

      // 24h reminder
      if (settings.remind24h !== false && diffMs <= 24 * 3600 * 1000 && diffMs > 0) {
        for (const st of partsRes.rows) {
          const idempotencyKey = `reminder_24h:${r.id}:${st.id}:${schedKey}`;
          const res = await dispatchInterviewNotification({
            student: st,
            round: roundObj,
            triggerType: 'INTERVIEW_REMINDER_24H',
            title: `Reminder: ${r.round_name} at ${r.company} within 24 hours`,
            message: `Your ${r.round_name} (${r.round_type}) for ${r.company} is scheduled for ${new Date(r.scheduled_at).toLocaleString()}.`,
            subject: `Reminder (24h): ${r.round_name} - ${r.company}`,
            heading: 'Upcoming Interview Reminder',
            bannerColor: '#4f46e5',
            introText: `This is a reminder that your <strong>${r.round_name}</strong> with <strong>${r.company}</strong> is coming up within 24 hours.`,
            idempotencyKey,
          });
          if (res.emailResult?.sent) summary.reminders24h += 1;
        }
      }

      // 1h reminder (optional)
      if (settings.remind1h === true && diffMs <= 3600 * 1000 && diffMs > 0) {
        for (const st of partsRes.rows) {
          const idempotencyKey = `reminder_1h:${r.id}:${st.id}:${schedKey}`;
          const res = await dispatchInterviewNotification({
            student: st,
            round: roundObj,
            triggerType: 'INTERVIEW_REMINDER_1H',
            title: `Starting Soon: ${r.round_name} at ${r.company} within 1 hour`,
            message: `Your ${r.round_name} for ${r.company} starts at ${new Date(r.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
            subject: `Starting Soon (1h): ${r.round_name} - ${r.company}`,
            heading: 'Interview Starting Soon',
            bannerColor: '#dc2626',
            introText: `Your <strong>${r.round_name}</strong> with <strong>${r.company}</strong> starts within 1 hour. Please be ready!`,
            idempotencyKey,
          });
          if (res.emailResult?.sent) summary.reminders1h += 1;
        }
      }
    }

    // 3. Retry FAILED notification logs safely (where attempts < max_attempts)
    const failedRes = await query(
      `SELECT * FROM notification_logs
       WHERE status = 'FAILED' AND attempts < max_attempts
       ORDER BY updated_at ASC
       LIMIT 20`
    );

    for (const log of failedRes.rows) {
      const html = log.payload?.html || `<p>${log.subject}</p>`;
      const retryRes = await deliverEmailWithLog({
        idempotencyKey: log.idempotency_key,
        roundId: log.round_id,
        userId: log.user_id,
        triggerType: log.trigger_type,
        to: log.recipient_email,
        subject: log.subject,
        html,
        payload: log.payload || {},
        ...(senderFn ? { senderFn } : {}),
      });
      if (retryRes.sent) summary.retried += 1;
      else summary.errors += 1;
    }
  } catch (err) {
    console.error('[ReminderScheduler Error]:', err.message);
    summary.errors += 1;
  }

  return summary;
}

export function startReminderScheduler(intervalMs = 60000) {
  if (schedulerHandle) return schedulerHandle;
  console.log(`[ReminderScheduler] Started background reminder loop (every ${intervalMs / 1000}s)`);
  schedulerHandle = setInterval(() => {
    processDueReminders().catch((err) => {
      console.error('[ReminderScheduler Interval Error]:', err.message);
    });
  }, intervalMs);
  return schedulerHandle;
}
