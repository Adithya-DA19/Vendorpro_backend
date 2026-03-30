const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');

exports.getInvoices = (req, res) => {
  const { status, paymentStatus, vendorId } = req.query;
  let invoices = db.invoices.map(inv => {
    const vendor = db.vendors.find(v => v.id === inv.vendorId);
    const po = db.purchaseOrders.find(p => p.id === inv.poId);
    return { ...inv, vendor, po };
  });

  if (status) invoices = invoices.filter(i => i.status === status);
  if (paymentStatus) invoices = invoices.filter(i => i.paymentStatus === paymentStatus);
  if (vendorId) invoices = invoices.filter(i => i.vendorId === vendorId);

  res.json({ success: true, data: invoices.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) });
};

exports.getInvoice = (req, res) => {
  const invoice = db.invoices.find(i => i.id === req.params.id);
  if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });

  const vendor = db.vendors.find(v => v.id === invoice.vendorId);
  const po = db.purchaseOrders.find(p => p.id === invoice.poId);
  const rfq = po ? db.rfqs.find(r => r.id === po.rfqId) : null;
  const items = po ? db.quotationItems.filter(i => i.quotationId === po.quotationId) : [];
  const payments = db.payments.filter(p => p.invoiceId === invoice.id);

  res.json({ success: true, data: { ...invoice, vendor, po, rfq, items, payments } });
};

exports.createInvoice = (req, res) => {
  const { poId, items, dueDate, paymentTerms, notes, tdsRate = 1 } = req.body;
  if (!poId) return res.status(400).json({ success: false, message: 'PO ID required' });

  const po = db.purchaseOrders.find(p => p.id === poId);
  if (!po) return res.status(404).json({ success: false, message: 'PO not found' });

  const subtotal = items
    ? items.reduce((s, i) => s + i.quantity * i.unitPrice, 0)
    : po.totalAmount;

  const cgst = subtotal * 0.09;
  const sgst = subtotal * 0.09;
  const tdsAmount = subtotal * (tdsRate / 100);

  const invoice = {
    id: uuidv4(),
    invoiceNumber: `INV-2026-${String(db.invoices.length + 1).padStart(4, '0')}`,
    poId, vendorId: po.vendorId,
    subtotal, cgst, sgst, igst: 0,
    tdsAmount, totalTax: cgst + sgst,
    grandTotal: subtotal + cgst + sgst,
    dueDate: dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    paymentTerms: paymentTerms || po.paymentTerms,
    notes, status: 'draft', paymentStatus: 'pending',
    budgetCode: `BDG-${Date.now()}`,
    createdBy: req.user.id, createdAt: new Date().toISOString()
  };

  db.invoices.push(invoice);

  if (items) {
    items.forEach(item => {
      db.invoiceItems.push({ id: uuidv4(), invoiceId: invoice.id, ...item });
    });
  }

  res.status(201).json({ success: true, data: invoice });
};

exports.approveInvoice = (req, res) => {
  const idx = db.invoices.findIndex(i => i.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Invoice not found' });

  db.invoices[idx].status = 'approved';
  db.invoices[idx].approvedBy = req.user.id;
  db.invoices[idx].approvedAt = new Date().toISOString();

  res.json({ success: true, data: db.invoices[idx], message: 'Invoice approved' });
};

exports.schedulePayment = (req, res) => {
  const invoice = db.invoices.find(i => i.id === req.params.id);
  if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });

  const { scheduledDate, paymentMethod, amount, notes } = req.body;
  if (!scheduledDate || !amount)
    return res.status(400).json({ success: false, message: 'Scheduled date and amount required' });

  const payment = {
    id: uuidv4(), invoiceId: invoice.id,
    amount: parseFloat(amount), scheduledDate, paymentMethod,
    notes, status: 'scheduled',
    createdBy: req.user.id, createdAt: new Date().toISOString()
  };
  db.payments.push(payment);

  const totalPaid = db.payments
    .filter(p => p.invoiceId === invoice.id && p.status !== 'cancelled')
    .reduce((s, p) => s + p.amount, 0);

  const idx = db.invoices.findIndex(i => i.id === invoice.id);
  if (totalPaid >= invoice.grandTotal) {
    db.invoices[idx].paymentStatus = 'paid';
  } else if (totalPaid > 0) {
    db.invoices[idx].paymentStatus = 'partial';
  }

  res.status(201).json({ success: true, data: payment });
};

exports.getInvoiceStats = (req, res) => {
  const stats = {
    total: db.invoices.length,
    draft: db.invoices.filter(i => i.status === 'draft').length,
    approved: db.invoices.filter(i => i.status === 'approved').length,
    paid: db.invoices.filter(i => i.paymentStatus === 'paid').length,
    overdue: db.invoices.filter(i => i.paymentStatus === 'pending' && new Date(i.dueDate) < new Date()).length,
    totalValue: db.invoices.reduce((s, i) => s + i.grandTotal, 0),
    pendingPayment: db.invoices
      .filter(i => i.paymentStatus === 'pending' || i.paymentStatus === 'partial')
      .reduce((s, i) => s + i.grandTotal, 0)
  };
  res.json({ success: true, data: stats });
};
