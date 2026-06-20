const express = require('express');
const router = express.Router();
const Room = require('../models/Room');
const Message = require('../models/Message');
const protect = require('../middleware/authMiddleware');
// Get all public rooms
router.get('/', protect, async (req, res) => {
const rooms = await Room.find({ isPrivate: false })
.populate('createdBy', 'username');
res.json(rooms);
});
// Create a room
router.post('/', protect, async (req, res) => {
try {
const room = await Room.create({
...req.body,
createdBy: req.user._id,
members: [req.user._id]
});
res.status(201).json(room);
} catch(err) { res.status(400).json({ message: err.message }); }
});
// Get message history for a room (last 50 messages)
router.get('/:roomId/messages', protect, async (req, res) => {
const messages = await Message.find({ room: req.params.roomId, type: 'room' })
.populate('sender', 'username avatar')
.sort({ createdAt: 1 })
.limit(50);
res.json(messages);
});
module.exports = router;