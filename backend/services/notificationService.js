import { query } from '../config/db.js';
import { sendMailStrict, buildInterviewEmailHtml } from './emailService.js';

export async function createInAppNotification({
  userId,
  type,
  title,
  message,
  link = '/interviews',
  metadata = {},
}) {
  try {
    const res = await query(
      `INSERT INTO notifications (user_id, type, title, message, link, metadata)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [userId, type, title, message, link, JSON.stringify(metadata || {})]
    );
    return res.rows[0];
  } catch (err) {
    console.error('[CreateInAppNotification Error]:', err.message);
    return null;
  }
}

export async function deliverEmailWithLog({
  idempotencyKey,
  roundId = null,
  userId,
  triggerType,
  to,
  subject,
  html,
  payload = {},
  senderFn = sendMailStrict,
}) {
  try {
    // Check or insert idempotent log row
    const existingRes = await query(
      'SELECT * FROM notification_logs WHERE idempotency_key = $1 LIMIT 1',
      [idempotencyKey]
    );

    let logRow = existingRes.rows[0];
    if (logRow && (logRow.status === 'SENT' || logRow.status === 'CANCELLED')) {
      return { skipped: true, status: logRow.status, log: logRow };
    }

    if (!logRow) {
      const ins = await query(
        `INSERT INTO notification_logs (
          idempotency_key, round_id, user_id, channel, trigger_type,
          recipient_email, subject, payload, status, attempts
        )
        VALUES ($1, $2, $3, 'EMAIL', $4, $5, $6, $7, 'PENDING', 0)
        ON CONFLICT (idempotency_key) DO NOTHING
        RETURNING *`,
        [
          idempotencyKey,
          roundId,
          userId,
          triggerType,
          to,
          subject,
          JSON.stringify({ ...payload, html }),
        ]
      );
      if (ins.rows.length === 0) {
        return { skipped: true, status: 'DUPLICATE' };
      }
      logRow = ins.rows[0];
    }

    try {
      await senderFn({ to, subject, html });
      const upd = await query(
        `UPDATE notification_logs
         SET status = 'SENT', attempts = attempts + 1, last_error = '', sent_at = NOW(), updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [logRow.id]
      );
      return { sent: true, status: 'SENT', log: upd.rows[0] };
    } catch (sendErr) {
      const upd = await query(
        `UPDATE notification_logs
         SET status = 'FAILED', attempts = attempts + 1, last_error = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [sendErr.message || 'SMTP delivery error', logRow.id]
      );
      console.error(`[NotificationLog FAILED] (${idempotencyKey}):`, sendErr.message);
      return { sent: false, status: 'FAILED', error: sendErr.message, log: upd.rows[0] };
    }
  } catch (err) {
    console.error('[DeliverEmailWithLog Error]:', err.message);
    return { sent: false, status: 'ERROR', error: err.message };
  }
}

export async function dispatchInterviewNotification({
  student,
  round,
  triggerType,
  title,
  message,
  subject,
  heading,
  bannerColor = '#4f46e5',
  introText = '',
  extraNote = '',
  idempotencyKey,
  sendEmail = true,
}) {
  const link = round.id ? `/interviews/${round.id}` : '/interviews';

  // Always create in-app notification (unless already created for this exact idempotency key)
  const existingInApp = await query(
    `SELECT id FROM notifications WHERE user_id = $1 AND metadata->>'idempotencyKey' = $2 LIMIT 1`,
    [student.id, idempotencyKey]
  );

  let inApp = null;
  if (existingInApp.rows.length === 0) {
    inApp = await createInAppNotification({
      userId: student.id,
      type: triggerType,
      title,
      message,
      link,
      metadata: { roundId: round.id, idempotencyKey },
    });
  }

  let emailResult = null;
  if (sendEmail && student.email) {
    const html = buildInterviewEmailHtml({
      studentName: student.name,
      company: round.company,
      jobTitle: round.jobTitle,
      roundName: round.roundName,
      roundType: round.roundType,
      scheduledAt: round.scheduledAt,
      durationMinutes: round.durationMinutes,
      venue: round.venue,
      prepTopics: round.prepTopics,
      instructions: round.instructions,
      roundId: round.id,
      heading: heading || title,
      bannerColor,
      introText,
      extraNote,
    });

    emailResult = await deliverEmailWithLog({
      idempotencyKey,
      roundId: round.id,
      userId: student.id,
      triggerType,
      to: student.email,
      subject,
      html,
      payload: { roundId: round.id, triggerType },
    });
  }

  return { inApp, emailResult };
}
