const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const protect = require('../middleware/authMiddleware');
const genToken = (id) => jwt.sign({id}, process.env.JWT_SECRET, {expiresIn:'7d'});
router.post('/register', async (req, res) => {
const { username, email, password } = req.body;
try {
if (await User.findOne({ email }))
return res.status(400).json({ message: 'Email already in use' });
const user = await User.create({ username, email, password });
res.status(201).json({ _id:user._id, username:user.username,
email:user.email, avatar:user.avatar, token:genToken(user._id) });
} catch(err) { res.status(500).json({ message: err.message }); }
});
router.post('/login', async (req, res) => {
const { email, password } = req.body;
try {
const user = await User.findOne({ email });
if (user && await user.matchPassword(password)) {
res.json({ _id:user._id, username:user.username,
email:user.email, avatar:user.avatar, token:genToken(user._id) });
} else res.status(401).json({ message: 'Invalid credentials' });
} catch(err) { res.status(500).json({ message: err.message }); }
});
router.get('/users', protect, async (req, res) => {
const users = await User.find({ _id: { $ne: req.user._id } })
.select('username avatar isOnline lastSeen');
res.json(users);
});
module.exports = router;