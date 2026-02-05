const mongoose = require('mongoose');

const billingItemSchema = new mongoose.Schema({
  description: { type: String, required: true },
  code: { type: String }, // CPT/HCPCS/Custom
  quantity: { type: Number, default: 1, min: 0 },
  unitPrice: { type: Number, default: 0, min: 0 },
  taxPercent: { type: Number, default: 0, min: 0 },
  amount: { type: Number, default: 0, min: 0 }, // computed quantity*unitPrice
});

const paymentSchema = new mongoose.Schema({
  amount: { type: Number, required: true, min: 0 },
  method: { type: String, enum: ['cash', 'card', 'upi', 'insurance', 'other'], default: 'cash' },
  date: { type: Date, default: Date.now },
  reference: { type: String },
});

const billingInvoiceSchema = new mongoose.Schema({
  encounterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Encounter', required: true },
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, refPath: 'createdByRole' },
  createdByRole: { type: String, enum: ['Admin', 'Receptionist', 'DataEntry'] },

  currency: { type: String, default: 'INR' },
  status: { type: String, enum: ['draft', 'issued', 'paid', 'cancelled'], default: 'draft' },

  items: { type: [billingItemSchema], default: [] },
  subtotal: { type: Number, default: 0, min: 0 },
  taxTotal: { type: Number, default: 0, min: 0 },
  total: { type: Number, default: 0, min: 0 },

  payments: { type: [paymentSchema], default: [] },
  notes: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('BillingInvoice', billingInvoiceSchema);
