const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const messageController = require('../controllers/messageController');
const { validate, sendMessageRules } = require('../utils/validation');

router.post('/send', auth, sendMessageRules(), validate, messageController.sendMessage);
router.get('/', auth, messageController.getMessages);

module.exports = router;
