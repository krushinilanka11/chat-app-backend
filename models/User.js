const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const userSchema = new mongoose.Schema({
username: { type: String, required: true, unique: true },
email: { type: String, required: true, unique: true, lowercase: true },
password: { type: String, required: true },
avatar: { type: String, default: 'https://i.pravatar.cc/100' },
isOnline: { type: Boolean, default: false },
lastSeen: { type: Date, default: Date.now },
}, { timestamps: true });
userSchema.pre('save', async function(next) {
if (!this.isModified('password')) return next();
this.password = await require('bcryptjs').hash(this.password, 10);
next();
});
userSchema.methods.matchPassword = async function(entered) {
return require('bcryptjs').compare(entered, this.password);
};
module.exports = mongoose.model('User', userSchema);