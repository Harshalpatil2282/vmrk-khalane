const mongoose = require('mongoose');

const campSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    date: {
      type: String, // YYYY-MM-DD for clean date handling across timezones
      required: true,
      trim: true,
    },
    numberOfDoctors: {
      type: Number,
      required: true,
      min: 1,
      max: 20,
      default: 2,
    },
    // Optional display names for each doctor station, e.g. { "1": "Dr. Sharma", "2": "Dr. Kaur" }
    doctorNames: {
      type: Map,
      of: String,
      default: {},
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    organizer: {
      type: String,
      trim: true,
      maxlength: 150,
      default: 'VMRK-Khalane',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Atomic counters for sequential queue numbering inside this camp
    mainCounter: {
      type: Number,
      default: 0,
    },
    doctorCounters: {
      type: Map,
      of: Number,
      default: {},
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Camp', campSchema);
