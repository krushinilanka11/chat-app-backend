const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const dotenv = require('dotenv');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const connectDB = require('./config/db');
const User = require('./models/User');
const Message = require('./models/Message');
dotenv.config();
connectDB();
const app = express();
const server = http.createServer(app); // HTTP server wraps Express
// Socket.io attaches to the HTTP server (not Express directly)
const io = new Server(server, {
cors: { origin: 'http://localhost:3000', methods: ['GET','POST'] }
});
app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/rooms', require('./routes/roomRoutes'));
// ■■ SOCKET.IO AUTH MIDDLEWARE ■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■
// Verify JWT token when a socket connection is made
io.use(async (socket, next) => {
const token = socket.handshake.auth.token;
if (!token) return next(new Error('Authentication required'));
try {
const decoded = jwt.verify(token, process.env.JWT_SECRET);
socket.user = await User.findById(decoded.id).select('-password');
next();
} catch (err) { next(new Error('Invalid token')); }
});
// ■■ SOCKET.IO EVENT HANDLERS ■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■
io.on('connection', async (socket) => {
console.log(`User connected: ${socket.user.username}`);
// Mark user as online
await User.findByIdAndUpdate(socket.user._id, { isOnline: true });
io.emit('userOnline', { userId: socket.user._id });
// ■■ JOIN A ROOM ■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■
socket.on('joinRoom', (roomId) => {
socket.join(roomId);
console.log(`${socket.user.username} joined room ${roomId}`);
// Notify others in the room
socket.to(roomId).emit('userJoined', {
username: socket.user.username,
message: `${socket.user.username} joined the room`
});
});
// ■■ LEAVE A ROOM ■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■
socket.on('leaveRoom', (roomId) => {
socket.leave(roomId);
socket.to(roomId).emit('userLeft', {
username: socket.user.username
});
});
// ■■ SEND MESSAGE TO ROOM ■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■
socket.on('sendMessage', async ({ roomId, content }) => {
try {
// Save to MongoDB
const message = await Message.create({
room: roomId,
sender: socket.user._id,
content: content,
type: 'room'
});
await message.populate('sender', 'username avatar');
// Broadcast to everyone in the room (including sender)
io.to(roomId).emit('newMessage', {
_id: message._id,
content: message.content,
sender: { username: socket.user.username, avatar: socket.user.avatar },
createdAt: message.createdAt
});
} catch(err) { socket.emit('error', { message: err.message }); }
});
// ■■ TYPING INDICATOR ■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■
socket.on('typing', (roomId) => {
socket.to(roomId).emit('typing', { username: socket.user.username });
});
socket.on('stopTyping', (roomId) => {
socket.to(roomId).emit('stopTyping', { username: socket.user.username });
});
// ■■ DIRECT MESSAGE ■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■
socket.on('sendDirect', async ({ recipientId, content }) => {
const message = await Message.create({
sender: socket.user._id, recipient: recipientId,
content, type: 'direct'
});
await message.populate('sender', 'username avatar');
// Emit to recipient's personal room
io.to(`user_${recipientId}`).emit('directMessage', {
from: { username: socket.user.username, avatar: socket.user.avatar },
content: message.content,
createdAt: message.createdAt
});
socket.emit('directMessage', { // also echo to sender
from: { username: 'You' }, content: message.content,
createdAt: message.createdAt
});
});
// ■■ JOIN PERSONAL ROOM (for DMs) ■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■
socket.join(`user_${socket.user._id}`);
// ■■ DISCONNECT ■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■
socket.on('disconnect', async () => {
await User.findByIdAndUpdate(socket.user._id, {
isOnline: false, lastSeen: new Date()
});
io.emit('userOffline', { userId: socket.user._id });
console.log(`User disconnected: ${socket.user.username}`);
});
});
server.listen(process.env.PORT || 5000, () =>
console.log(`Chat server running on port ${process.env.PORT}`));