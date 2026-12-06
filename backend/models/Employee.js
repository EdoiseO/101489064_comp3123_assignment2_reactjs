const mongoose = require('mongoose');

const employeeSchema = new mongoose.Schema({
  first_name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  last_name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    maxlength: 254
  },
  position: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  salary: {
    type: Number,
    required: true,
    min: 0.01,
    max: 1000000000
  },
  date_of_joining: {
    type: Date,
    required: true
  },
  department: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  profile_picture: { type: String, default: null },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    immutable: true,
    index: true
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  strict: 'throw'
});

employeeSchema.set('toJSON', {
  transform: (_document, result) => {
    delete result.__v;
    return result;
  }
});

module.exports = mongoose.model('Employee', employeeSchema);
