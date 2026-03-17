const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const db = require('../db');

// @route   GET api/users/profile
// @desc    Get user profile details
// @access  Private
router.get('/profile', auth, async (req, res) => {
    try {
        const [users] = await db.query(
            'SELECT id, name, email, role, created_at FROM users WHERE id = ?',
            [req.user.id]
        );

        if (users.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.json({ success: true, user: users[0] });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server error');
    }
});

// @route   PUT api/users/profile
// @desc    Update user profile details
// @access  Private
router.put('/profile', auth, async (req, res) => {
    const { name, email } = req.body;

    // Simple validation
    if (!name || !email) {
        return res.status(400).json({ success: false, message: 'Please include all fields' });
    }

    try {
        await db.query(
            'UPDATE users SET name = ?, email = ? WHERE id = ?',
            [name, email, req.user.id]
        );

        // Fetch updated user
        const [updatedUser] = await db.query(
            'SELECT id, name, email, role, created_at FROM users WHERE id = ?',
            [req.user.id]
        );

        // Log activity
        await db.query(
            'INSERT INTO activity_logs (user_id, event_type, description) VALUES (?, ?, ?)',
            [req.user.id, 'Profile Update', `User updated profile details`]
        );

        // Broadcast via Socket.IO
        const io = req.app.get('io');
        // Notify the specific user room of their own update
        io.to(`user_${req.user.id}`).emit('profile_updated', {
            message: 'Your profile has been updated.',
            user: updatedUser[0]
        });

        // Optionally, send a notification to their notifications table
        await db.query(
            'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
            [req.user.id, `Profile updated to Name: ${name}, Email: ${email}`]
        );

        res.json({ success: true, user: updatedUser[0], message: 'Profile updated successfully' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server error - possible duplicate email');
    }
});

module.exports = router;
