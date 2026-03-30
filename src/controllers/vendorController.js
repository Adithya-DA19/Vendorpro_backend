const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');

exports.getVendors = (req, res) => {
  const { status, category, search, page = 1, limit = 20 } = req.query;
  let vendors = [...db.vendors];

  if (status) vendors = vendors.filter(v => v.status === status);
  if (category) vendors = vendors.filter(v => v.category === category);
  if (search) {
    const s = search.toLowerCase();
    vendors = vendors.filter(v =>
      v.companyName.toLowerCase().includes(s) ||
      v.email.toLowerCase().includes(s) ||
      v.gstNumber?.toLowerCase().includes(s)
    );
  }

  const total = vendors.length;
  const start = (page - 1) * limit;
  const paginated = vendors.slice(start, start + parseInt(limit));

  res.json({ success: true, data: paginated, total, page: parseInt(page), limit: parseInt(limit) });
};

exports.getVendor = (req, res) => {
  const vendor = db.vendors.find(v => v.id === req.params.id);
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

  const evaluations = db.vendorEvaluations.filter(e => e.vendorId === vendor.id);
  const documents = db.vendorDocuments.filter(d => d.vendorId === vendor.id);
  const orders = db.purchaseOrders.filter(po => po.vendorId === vendor.id);

  res.json({ success: true, data: { ...vendor, evaluations, documents, recentOrders: orders.slice(-5) } });
};

exports.createVendor = (req, res) => {
  const {
    companyName, contactPerson, email, phone, address, city, state, pincode, country,
    gstNumber, panNumber, category, bankName, bankAccountNo, ifscCode
  } = req.body;

  if (!companyName || !email || !gstNumber)
    return res.status(400).json({ success: false, message: 'Company name, email, and GST are required' });

  if (db.vendors.find(v => v.email === email))
    return res.status(409).json({ success: false, message: 'Vendor with this email already exists' });

  const vendor = {
    id: uuidv4(), companyName, contactPerson, email, phone,
    address, city, state, pincode, country: country || 'India',
    gstNumber, panNumber, category: category || 'general',
    bankName, bankAccountNo, ifscCode,
    status: 'pending', ratingScore: 0, performanceScore: 0,
    onTimeDelivery: 0, qualityScore: 0, totalOrders: 0, totalValue: 0,
    preQualified: false, blacklistReason: null,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
  };

  db.vendors.push(vendor);
  res.status(201).json({ success: true, data: vendor, message: 'Vendor registered successfully' });
};

exports.updateVendor = (req, res) => {
  const idx = db.vendors.findIndex(v => v.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Vendor not found' });

  const updated = { ...db.vendors[idx], ...req.body, id: req.params.id, updatedAt: new Date().toISOString() };
  db.vendors[idx] = updated;
  res.json({ success: true, data: updated });
};

exports.approveVendor = (req, res) => {
  const idx = db.vendors.findIndex(v => v.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Vendor not found' });

  db.vendors[idx].status = 'approved';
  db.vendors[idx].updatedAt = new Date().toISOString();
  res.json({ success: true, data: db.vendors[idx], message: 'Vendor approved' });
};

exports.blacklistVendor = (req, res) => {
  const idx = db.vendors.findIndex(v => v.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Vendor not found' });

  const { reason } = req.body;
  if (!reason) return res.status(400).json({ success: false, message: 'Blacklist reason required' });

  db.vendors[idx].status = 'blacklisted';
  db.vendors[idx].blacklistReason = reason;
  db.vendors[idx].updatedAt = new Date().toISOString();
  res.json({ success: true, data: db.vendors[idx], message: 'Vendor blacklisted' });
};

exports.evaluateVendor = (req, res) => {
  const vendor = db.vendors.find(v => v.id === req.params.id);
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

  const { qualityScore, deliveryScore, responseScore, complianceScore, comments } = req.body;
  if (!qualityScore || !deliveryScore)
    return res.status(400).json({ success: false, message: 'Quality and delivery scores required' });

  const overallScore = Math.round((qualityScore + deliveryScore + (responseScore || 0) + (complianceScore || 0)) / 4);

  const evaluation = {
    id: uuidv4(), vendorId: vendor.id,
    qualityScore, deliveryScore, responseScore: responseScore || 0,
    complianceScore: complianceScore || 0, overallScore, comments,
    evaluatedBy: req.user.id, evaluatedAt: new Date().toISOString()
  };
  db.vendorEvaluations.push(evaluation);

  // Update vendor scores
  const idx = db.vendors.findIndex(v => v.id === vendor.id);
  db.vendors[idx].performanceScore = overallScore;
  db.vendors[idx].qualityScore = qualityScore;
  db.vendors[idx].onTimeDelivery = deliveryScore;
  db.vendors[idx].ratingScore = Math.round(overallScore / 20 * 10) / 10;
  db.vendors[idx].preQualified = overallScore >= 70;

  res.status(201).json({ success: true, data: evaluation });
};

exports.getStats = (req, res) => {
  const stats = {
    total: db.vendors.length,
    approved: db.vendors.filter(v => v.status === 'approved').length,
    pending: db.vendors.filter(v => v.status === 'pending').length,
    blacklisted: db.vendors.filter(v => v.status === 'blacklisted').length,
    byCategory: {},
    topVendors: db.vendors.sort((a, b) => b.performanceScore - a.performanceScore).slice(0, 5)
  };

  db.vendors.forEach(v => {
    stats.byCategory[v.category] = (stats.byCategory[v.category] || 0) + 1;
  });

  res.json({ success: true, data: stats });
};
