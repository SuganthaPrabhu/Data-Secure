const express = require('express');
const router = express.Router();
const authRoutes = require('./authRoutes');
const messageRoutes = require('./messageRoutes');
const userRoutes = require('./userRoutes');

router.use('/auth', authRoutes);
router.use('/messages', messageRoutes);
router.use('/users', userRoutes);

router.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

module.exports = router;
