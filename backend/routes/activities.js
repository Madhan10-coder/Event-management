const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const db = require('../db');

// @route   GET api/activities
// @desc    Get user activity logs
// @access  Private
router.get('/', auth, async (req, res) => {
    try {
        const [activities] = await db.query(
            'SELECT * FROM activity_logs WHERE user_id = ? ORDER BY timestamp DESC LIMIT 50',
            [req.user.id]
        );
        res.json({ success: true, activities });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/activities
// @desc    Log a new activity (Internal test/manual trigger API)
// @access  Private
router.post('/', auth, async (req, res) => {
    const { event_type, description } = req.body;
    try {
        const [result] = await db.query(
            'INSERT INTO activity_logs (user_id, event_type, description) VALUES (?, ?, ?)',
            [req.user.id, event_type, description]
        );

        // Fetch the inserted record to return/broadcast
        const [newLog] = await db.query('SELECT * FROM activity_logs WHERE id = ?', [result.insertId]);

        // Real-time broadcast
        const io = req.app.get('io');
        io.to(`user_${req.user.id}`).emit('new_activity', newLog[0]);

        res.json({ success: true, activity: newLog[0] });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
