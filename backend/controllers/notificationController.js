import { query } from '../config/db.js';

export const getMyNotifications = async (req, res) => {
  try {
    const [listRes, countRes] = await Promise.all([
      query(
        `SELECT * FROM notifications
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [req.user._id]
      ),
      query(
        `SELECT COUNT(*)::int AS unread_count
         FROM notifications
         WHERE user_id = $1 AND is_read = false`,
        [req.user._id]
      ),
    ]);

    return res.status(200).json({
      success: true,
      data: listRes.rows.map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        message: r.message,
        link: r.link || '/interviews',
        isRead: Boolean(r.is_read),
        metadata: r.metadata || {},
        createdAt: r.created_at,
      })),
      unreadCount: countRes.rows[0]?.unread_count || 0,
    });
  } catch (error) {
    console.error('[GetMyNotifications Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch notifications',
    });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    const resUpd = await query(
      `UPDATE notifications
       SET is_read = true
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [req.params.id, req.user._id]
    );

    if (resUpd.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: resUpd.rows[0],
    });
  } catch (error) {
    console.error('[MarkNotificationRead Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to mark notification as read',
    });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    await query(
      `UPDATE notifications
       SET is_read = true
       WHERE user_id = $1 AND is_read = false`,
      [req.user._id]
    );
    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read',
    });
  } catch (error) {
    console.error('[MarkAllNotificationsRead Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to mark all notifications as read',
    });
  }
};

export const getNotificationLogs = async (req, res) => {
  try {
    const resLogs = await query(
      `SELECT id, idempotency_key, round_id, user_id, trigger_type, recipient_email, subject, status, attempts, last_error, sent_at, created_at
       FROM notification_logs
       ORDER BY created_at DESC
       LIMIT 50`
    );
    return res.status(200).json({
      success: true,
      data: resLogs.rows,
    });
  } catch (error) {
    console.error('[GetNotificationLogs Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch notification logs',
    });
  }
};
