const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      minlength: 2,
      maxlength: 50,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    role: {
      type: String,
      enum: ['admin', 'registration', 'doctor'],
      required: true,
    },
    // Optional default doctor station number (e.g., 1 for D1, 2 for D2)
    assignedDoctorNo: {
      type: Number,
      min: 1,
      max: 50,
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.methods.verifyPassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

userSchema.statics.hashPassword = function (plainPassword) {
  return bcrypt.hash(plainPassword, 10);
};

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    username: this.username,
    fullName: this.fullName,
    role: this.role,
    assignedDoctorNo: this.assignedDoctorNo,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
