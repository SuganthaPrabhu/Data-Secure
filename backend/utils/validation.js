/**
 * Input validation helpers and sanitization.
 */
const { body, param, validationResult } = require('express-validator');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

const registerRules = () => [
  body('username')
    .trim()
    .isLength({ min: 3, max: 50 })
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Username: 3–50 chars, alphanumeric, underscore, hyphen only'),
  body('email').trim().isEmail().normalizeEmail(),
  body('password')
    .isLength({ min: 10 })
    .withMessage('Password must be at least 10 characters')
];

const loginRules = () => [
  body('email').trim().isEmail().normalizeEmail(),
  body('password').notEmpty().withMessage('Password required')
];

const sendMessageRules = () => [
  body('receiver_id').isUUID().withMessage('Valid receiver UUID required'),
  body('message').notEmpty().trim().isLength({ max: 10000 }).withMessage('Message 1–10000 chars')
];

const getMessagesRules = () => [
  param('userId').optional().isUUID()
];

module.exports = {
  validate,
  registerRules,
  loginRules,
  sendMessageRules,
  getMessagesRules
};
