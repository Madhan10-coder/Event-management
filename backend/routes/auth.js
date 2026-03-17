const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');

// @route   POST api/auth/register
// @desc    Register user
// @access  Public
router.post('/register', async (req, res) => {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password || !role) {
        return res.status(400).json({ success: false, message: 'Please provide all fields' });
    }

    try {
        // Check if user exists
        const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        if (users.length > 0) {
            return res.status(400).json({ success: false, message: 'User already exists' });
        }

        // Encrypt password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Insert User
        const [result] = await db.query(
            'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
            [name, email, hashedPassword, role]
        );

        const userId = result.insertId;

        // Create Activity Log
        await db.query(
            'INSERT INTO activity_logs (user_id, event_type, description) VALUES (?, ?, ?)',
            [userId, 'User Registration', `New user registered: ${email}`]
        );

        // Return JWT
        const payload = {
            user: {
                id: userId,
                role: role
            }
        };

        jwt.sign(
            payload,
            process.env.JWT_SECRET,
            { expiresIn: '5h' },
            (err, token) => {
                if (err) throw err;
                res.status(201).json({ success: true, token, user: { id: userId, name, email, role } });
            }
        );
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// @route   POST api/auth/login
// @desc    Authenticate user & get token
// @access  Public
router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    console.log(`Login attempt for: ${email}`);

    try {
        // Check if user exists
        const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        if (users.length === 0) {
            console.log(`Login failed: User not found - ${email}`);
            return res.status(400).json({ success: false, message: 'Invalid Credentials' });
        }

        const user = users[0];

        // Is match
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            console.log(`Login failed: Password mismatch - ${email}`);
            return res.status(400).json({ success: false, message: 'Invalid Credentials' });
        }

        // Log activity
        await db.query(
            'INSERT INTO activity_logs (user_id, event_type, description) VALUES (?, ?, ?)',
            [user.id, 'User Login', `User logged in from IP`]
        );

        // Return JWT
        const payload = {
            user: {
                id: user.id,
                role: user.role
            }
        };

        jwt.sign(
            payload,
            process.env.JWT_SECRET,
            { expiresIn: '5h' },
            (err, token) => {
                if (err) throw err;
                res.json({ success: true, token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
            }
        );
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// @route   POST api/auth/logout
// @desc    Logout user route - mostly handled on client side for JWT, but can be used for logging
// @access  Private (usually we protect this, but keeping simple here as client destroys token)
router.post('/logout', async (req, res) => {
    // Assuming frontend sends userId in body for logging. 
    // Better implementation would use auth middleware.
    const { userId } = req.body;

    if (userId) {
        try {
            await db.query(
                'INSERT INTO activity_logs (user_id, event_type, description) VALUES (?, ?, ?)',
                [userId, 'User Logout', `User logged out`]
            );
        } catch (e) { console.error('Error logging logout', e); }
    }
    res.json({ success: true, message: 'Logged out successfully' });
});


module.exports = router;
