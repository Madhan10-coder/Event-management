const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const db = require('../db');

// @route   GET api/events
// @desc    Get all events
// @access  Private
router.get('/', auth, async (req, res) => {
    try {
        const [events] = await db.query(
            'SELECT events.*, users.name as creator_name FROM events JOIN users ON events.user_id = users.id ORDER BY event_date ASC'
        );
        res.json({ success: true, events });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/events/my-registrations
// @desc    Get events current user is registered for
// @access  Private
router.get('/my-registrations', auth, async (req, res) => {
    try {
        const [registrations] = await db.query(
            `SELECT events.* FROM events 
             JOIN event_registrations ON events.id = event_registrations.event_id 
             WHERE event_registrations.user_id = ? 
             ORDER BY event_date ASC`,
            [req.user.id]
        );
        res.json({ success: true, registrations });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/events
// @desc    Create a new event (All authenticated users)
// @access  Private
router.post('/', auth, async (req, res) => {
    const {
        title, description, event_date, location,
        category, mode, online_link, capacity, price, visibility, tags, end_date
    } = req.body;

    if (!title || !event_date) {
        return res.status(400).json({ success: false, message: 'Please provide title and event date' });
    }

    // Build an enriched description that captures the extra fields
    // (the existing DB schema only has a description column — we embed the extras there)
    let fullDescription = description || '';
    const extras = [];
    if (category)    extras.push(`Category: ${category}`);
    if (mode)        extras.push(`Mode: ${mode}`);
    if (online_link) extras.push(`Link: ${online_link}`);
    if (capacity)    extras.push(`Capacity: ${capacity}`);
    if (price !== undefined && price !== null) extras.push(`Price: ₹${price}`);
    if (visibility)  extras.push(`Visibility: ${visibility}`);
    if (tags)        extras.push(`Tags: ${tags}`);
    if (end_date)    extras.push(`End Date: ${end_date}`);
    if (extras.length) {
        fullDescription += (fullDescription ? '\n\n' : '') + extras.join(' | ');
    }

    try {
        const [result] = await db.query(
            'INSERT INTO events (user_id, title, description, event_date, location) VALUES (?, ?, ?, ?, ?)',
            [req.user.id, title, fullDescription, event_date, location || null]
        );

        const eventId = result.insertId;
        const [newEvent] = await db.query('SELECT * FROM events WHERE id = ?', [eventId]);

        // Log activity
        await db.query(
            'INSERT INTO activity_logs (user_id, event_type, description) VALUES (?, ?, ?)',
            [req.user.id, 'Event Created', `${req.user.name || 'User'} created event: ${title}`]
        );

        // Real-time broadcast
        const io = req.app.get('io');
        io.emit('new_event', newEvent[0]);

        res.status(201).json({ success: true, event: newEvent[0] });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   DELETE api/events/:id
// @desc    Delete an event (Admin only)
// @access  Private/Admin
router.delete('/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Access denied. Admins only.' });
    }

    try {
        const [event] = await db.query('SELECT * FROM events WHERE id = ?', [req.params.id]);
        if (event.length === 0) {
            return res.status(404).json({ success: false, message: 'Event not found' });
        }

        await db.query('DELETE FROM events WHERE id = ?', [req.params.id]);

        // Log activity
        await db.query(
            'INSERT INTO activity_logs (user_id, event_type, description) VALUES (?, ?, ?)',
            [req.user.id, 'Event Deleted', `Admin deleted event ID: ${req.params.id}`]
        );

        const io = req.app.get('io');
        io.emit('event_deleted', req.params.id);

        res.json({ success: true, message: 'Event removed' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/events/register/:id
// @desc    Register for an event
// @access  Private
router.post('/register/:id', auth, async (req, res) => {
    try {
        const [event] = await db.query('SELECT * FROM events WHERE id = ?', [req.params.id]);
        if (event.length === 0) {
            return res.status(404).json({ success: false, message: 'Event not found' });
        }

        // Check if already registered
        const [existing] = await db.query(
            'SELECT * FROM event_registrations WHERE user_id = ? AND event_id = ?',
            [req.user.id, req.params.id]
        );

        if (existing.length > 0) {
            return res.status(400).json({ success: false, message: 'Already registered for this event' });
        }

        await db.query(
            'INSERT INTO event_registrations (user_id, event_id) VALUES (?, ?)',
            [req.user.id, req.params.id]
        );

        // Log activity
        await db.query(
            'INSERT INTO activity_logs (user_id, event_type, description) VALUES (?, ?, ?)',
            [req.user.id, 'Event Registration', `Registered for event: ${event[0].title}`]
        );

        res.json({ success: true, message: 'Successfully registered for event' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
