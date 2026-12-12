const mongoose = require('mongoose');

const supplierSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Supplier name is required'],
      trim: true,
      maxlength: [150, 'Supplier name cannot exceed 150 characters'],
    },
    code: {
      type: String,
      required: [true, 'Supplier code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    contactPerson: {
      type: String,
      required: [true, 'Contact person is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Supplier email is required'],
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    address: {
      street: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      country: { type: String, trim: true, default: 'USA' },
      postalCode: { type: String, trim: true, default: '' },
    },
    categories: [
      {
        type: String,
        trim: true,
      },
    ],
    paymentTerms: {
      type: String,
      trim: true,
      default: 'Net 30',
    },
    averageLeadTimeDays: {
      type: Number,
      min: [1, 'Lead time must be at least 1 day'],
      default: 5,
    },
    reliabilityScore: {
      type: Number,
      min: [0, 'Reliability score must be between 0 and 100'],
      max: [100, 'Reliability score must be between 0 and 100'],
      default: 90,
    },
    onTimeDeliveryRate: {
      type: Number,
      min: 0,
      max: 100,
      default: 92,
    },
    totalOrdersDelivered: {
      type: Number,
      min: 0,
      default: 0,
    },
    onTimeDeliveries: {
      type: Number,
      min: 0,
      default: 0,
    },
    delayedDeliveries: {
      type: Number,
      min: 0,
      default: 0,
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive', 'On Hold'],
      default: 'Active',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

supplierSchema.index({ status: 1, reliabilityScore: -1 });
supplierSchema.index({ name: 'text', code: 'text', contactPerson: 'text' });

module.exports = mongoose.model('Supplier', supplierSchema);
