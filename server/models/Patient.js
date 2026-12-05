const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema(
  {
    campId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Camp',
      required: true,
      index: true,
    },
    fName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    middleName: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    age: {
      type: Number,
      required: true,
      min: 0,
      max: 120,
    },
    weight: {
      type: Number,
      required: true,
      min: 0,
      max: 120,
    },
    healthIssue: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    doctorNo: {
      type: Number,
      required: true,
      min: 1,
      max: 20,
      index: true,
    },
    mainListNo: {
      type: Number,
      required: true,
      min: 1,
    },
    doctorQueueNo: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: ['waiting', 'completed'],
      default: 'waiting',
      index: true,
    },
    diagnosis: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    suggestedMedicine: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    doctorNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    registeredBy: {
      type: String,
      trim: true,
      default: '',
    },
    checkedBy: {
      type: String,
      trim: true,
      default: '',
    },
    registeredAt: {
      type: Date,
      default: Date.now,
    },
    checkedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

patientSchema.index({ campId: 1, mainListNo: 1 }, { unique: true });
patientSchema.index({ campId: 1, doctorNo: 1, doctorQueueNo: 1 }, { unique: true });

module.exports = mongoose.model('Patient', patientSchema);
