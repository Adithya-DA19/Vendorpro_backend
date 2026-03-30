const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');

// ===== RFQ =====
exports.getRFQs = (req, res) => {
  const { status, category } = req.query;
  let rfqs = db.rfqs.map(rfq => {
    const vendorCount = db.rfqVendors.filter(rv => rv.rfqId === rfq.id).length;
    const quotationCount = db.quotations.filter(q => q.rfqId === rfq.id).length;
    return { ...rfq, vendorCount, quotationCount };
  });

  if (status) rfqs = rfqs.filter(r => r.status === status);
  if (category) rfqs = rfqs.filter(r => r.category === category);

  res.json({ success: true, data: rfqs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) });
};

exports.getRFQ = (req, res) => {
  const rfq = db.rfqs.find(r => r.id === req.params.id);
  if (!rfq) return res.status(404).json({ success: false, message: 'RFQ not found' });

  const rfqVendors = db.rfqVendors.filter(rv => rv.rfqId === rfq.id).map(rv => {
    const vendor = db.vendors.find(v => v.id === rv.vendorId);
    return { ...rv, vendor };
  });

  const quotations = db.quotations.filter(q => q.rfqId === rfq.id).map(q => {
    const vendor = db.vendors.find(v => v.id === q.vendorId);
    const items = db.quotationItems.filter(i => i.quotationId === q.id);
    return { ...q, vendor, items };
  });

  res.json({ success: true, data: { ...rfq, rfqVendors, quotations } });
};

exports.createRFQ = (req, res) => {
  const {
    title, description, category, specifications, quantity, unit,
    estimatedBudget, submissionDeadline, deliveryDate, paymentTerms, vendorIds = []
  } = req.body;

  if (!title || !category || !submissionDeadline)
    return res.status(400).json({ success: false, message: 'Title, category, and deadline required' });

  const rfq = {
    id: uuidv4(),
    rfqNumber: `RFQ-2026-${String(db.rfqs.length + 1).padStart(4, '0')}`,
    title, description, category, specifications, quantity, unit,
    estimatedBudget, submissionDeadline, deliveryDate, paymentTerms,
    status: 'draft', createdBy: req.user.id, createdAt: new Date().toISOString()
  };
  db.rfqs.push(rfq);

  // Assign vendors
  vendorIds.forEach(vendorId => {
    db.rfqVendors.push({
      id: uuidv4(), rfqId: rfq.id, vendorId,
      sentAt: new Date().toISOString(), viewed: false, responded: false
    });
  });

  res.status(201).json({ success: true, data: rfq });
};

exports.sendRFQ = (req, res) => {
  const idx = db.rfqs.findIndex(r => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'RFQ not found' });

  const { vendorIds } = req.body;

  if (vendorIds && vendorIds.length > 0) {
    vendorIds.forEach(vendorId => {
      const exists = db.rfqVendors.find(rv => rv.rfqId === req.params.id && rv.vendorId === vendorId);
      if (!exists) {
        db.rfqVendors.push({
          id: uuidv4(), rfqId: req.params.id, vendorId,
          sentAt: new Date().toISOString(), viewed: false, responded: false
        });
      }
    });
  }

  db.rfqs[idx].status = 'open';
  db.rfqs[idx].sentAt = new Date().toISOString();

  res.json({ success: true, data: db.rfqs[idx], message: `RFQ sent to ${vendorIds?.length || 0} vendors` });
};

exports.closeRFQ = (req, res) => {
  const idx = db.rfqs.findIndex(r => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'RFQ not found' });

  db.rfqs[idx].status = 'closed';
  res.json({ success: true, data: db.rfqs[idx] });
};

// ===== QUOTATIONS =====
exports.getQuotations = (req, res) => {
  const { rfqId, vendorId, status } = req.query;
  let quotations = db.quotations.map(q => {
    const vendor = db.vendors.find(v => v.id === q.vendorId);
    const rfq = db.rfqs.find(r => r.id === q.rfqId);
    const items = db.quotationItems.filter(i => i.quotationId === q.id);
    return { ...q, vendor, rfq, items };
  });

  if (rfqId) quotations = quotations.filter(q => q.rfqId === rfqId);
  if (vendorId) quotations = quotations.filter(q => q.vendorId === vendorId);
  if (status) quotations = quotations.filter(q => q.status === status);

  res.json({ success: true, data: quotations });
};

exports.submitQuotation = (req, res) => {
  const { rfqId, vendorId, items, validUntil, deliveryDays, paymentTerms, warranty, notes } = req.body;

  if (!rfqId || !vendorId || !items?.length)
    return res.status(400).json({ success: false, message: 'RFQ, vendor, and items required' });

  const rfq = db.rfqs.find(r => r.id === rfqId);
  if (!rfq) return res.status(404).json({ success: false, message: 'RFQ not found' });

  if (rfq.status !== 'open')
    return res.status(400).json({ success: false, message: 'RFQ is not accepting quotations' });

  const totalAmount = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const taxAmount = items.reduce((sum, item) => sum + (item.quantity * item.unitPrice * item.gstRate / 100), 0);

  const quotation = {
    id: uuidv4(),
    quotationNumber: `QT-2026-${String(db.quotations.length + 1).padStart(4, '0')}`,
    rfqId, vendorId, totalAmount, taxAmount,
    grandTotal: totalAmount + taxAmount,
    validUntil, deliveryDays, paymentTerms, warranty, notes,
    status: 'submitted', isRecommended: false,
    createdAt: new Date().toISOString()
  };
  db.quotations.push(quotation);

  items.forEach(item => {
    db.quotationItems.push({
      id: uuidv4(), quotationId: quotation.id, ...item,
      totalPrice: item.quantity * item.unitPrice
    });
  });

  // Mark vendor as responded
  const rvIdx = db.rfqVendors.findIndex(rv => rv.rfqId === rfqId && rv.vendorId === vendorId);
  if (rvIdx !== -1) db.rfqVendors[rvIdx].responded = true;

  res.status(201).json({ success: true, data: quotation });
};

exports.compareQuotations = (req, res) => {
  const { rfqId } = req.params;
  const quotations = db.quotations.filter(q => q.rfqId === rfqId).map(q => {
    const vendor = db.vendors.find(v => v.id === q.vendorId);
    const items = db.quotationItems.filter(i => i.quotationId === q.id);
    return { ...q, vendor, items };
  });

  if (!quotations.length)
    return res.status(404).json({ success: false, message: 'No quotations for this RFQ' });

  const sorted = [...quotations].sort((a, b) => a.grandTotal - b.grandTotal);
  const lowestPrice = sorted[0];
  const bestValue = quotations.reduce((best, q) => {
    const vendor = db.vendors.find(v => v.id === q.vendorId);
    const score = (1 / q.grandTotal * 1000000) * 0.4 +
      (vendor?.ratingScore || 0) * 10 +
      (100 / (q.deliveryDays || 30)) * 5;
    return score > (best.score || 0) ? { ...q, score } : best;
  }, {});

  const analysis = {
    priceRange: { min: sorted[0].grandTotal, max: sorted[sorted.length - 1].grandTotal },
    avgPrice: quotations.reduce((s, q) => s + q.grandTotal, 0) / quotations.length,
    lowestPriceVendorId: lowestPrice.vendorId,
    bestValueVendorId: bestValue.vendorId,
    recommendation: `${db.vendors.find(v => v.id === lowestPrice.vendorId)?.companyName} offers the lowest price at ₹${lowestPrice.grandTotal.toLocaleString()}`
  };

  res.json({ success: true, data: { quotations: sorted, analysis } });
};

exports.acceptQuotation = (req, res) => {
  const idx = db.quotations.findIndex(q => q.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Quotation not found' });

  // Reject all others for same RFQ
  const rfqId = db.quotations[idx].rfqId;
  db.quotations.forEach((q, i) => {
    if (q.rfqId === rfqId && q.id !== req.params.id) {
      db.quotations[i].status = 'rejected';
    }
  });

  db.quotations[idx].status = 'accepted';
  db.quotations[idx].acceptedAt = new Date().toISOString();
  db.rfqs[db.rfqs.findIndex(r => r.id === rfqId)].status = 'closed';

  res.json({ success: true, data: db.quotations[idx], message: 'Quotation accepted' });
};

exports.addNegotiation = (req, res) => {
  const { quotationId, message, proposedPrice } = req.body;
  const negotiation = {
    id: uuidv4(), quotationId, message, proposedPrice,
    createdBy: req.user.id, createdAt: new Date().toISOString()
  };
  db.negotiations.push(negotiation);
  res.status(201).json({ success: true, data: negotiation });
};

exports.getNegotiations = (req, res) => {
  const negotiations = db.negotiations.filter(n => n.quotationId === req.params.quotationId);
  res.json({ success: true, data: negotiations });
};
