const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const db = require('../db');

// @route   GET api/notifications
// @desc    Get user notifications
// @access  Private
router.get('/', auth, async (req, res) => {
    try {
        const [notifications] = await db.query(
            'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
            [req.user.id]
        );
        res.json({ success: true, notifications });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PUT api/notifications/:id/read
// @desc    Mark a notification as read
// @access  Private
router.put('/:id/read', auth, async (req, res) => {
    try {
        await db.query(
            'UPDATE notifications SET status = "read" WHERE id = ? AND user_id = ?',
            [req.params.id, req.user.id]
        );
        res.json({ success: true, message: 'Notification marked as read' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/notifications
// @desc    Create a new notification (For testing/internal mechanics)
// @access  Private
router.post('/', auth, async (req, res) => {
    const { message } = req.body;
    try {
        const [result] = await db.query(
            'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
            [req.user.id, message]
        );

        // Fetch the new notification complete data
        const [newNotif] = await db.query('SELECT * FROM notifications WHERE id = ?', [result.insertId]);

        // Real-time broadcast
        const io = req.app.get('io');
        io.to(`user_${req.user.id}`).emit('new_notification', newNotif[0]);

        res.json({ success: true, notification: newNotif[0] });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
