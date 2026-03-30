const db = require('../config/database');

exports.getDashboard = (req, res) => {
  const now = new Date();
  const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

  // KPIs
  const kpis = {
    totalVendors: db.vendors.length,
    approvedVendors: db.vendors.filter(v => v.status === 'approved').length,
    activeRFQs: db.rfqs.filter(r => r.status === 'open').length,
    pendingQuotations: db.quotations.filter(q => q.status === 'submitted').length,
    pendingPOs: db.purchaseOrders.filter(p => p.status === 'pending_approval').length,
    pendingInvoices: db.invoices.filter(i => i.status === 'draft').length,
    overdueInvoices: db.invoices.filter(i => i.paymentStatus === 'pending' && new Date(i.dueDate) < now).length,
    totalProcurementValue: db.purchaseOrders.reduce((s, p) => s + p.grandTotal, 0),
    monthlySpend: db.purchaseOrders
      .filter(p => new Date(p.createdAt) > thirtyDaysAgo)
      .reduce((s, p) => s + p.grandTotal, 0)
  };

  // Recent activity
  const recentRFQs = db.rfqs
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5)
    .map(r => ({ id: r.id, rfqNumber: r.rfqNumber, title: r.title, status: r.status, createdAt: r.createdAt }));

  const recentPOs = db.purchaseOrders
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5)
    .map(p => {
      const vendor = db.vendors.find(v => v.id === p.vendorId);
      return { id: p.id, poNumber: p.poNumber, vendorName: vendor?.companyName, grandTotal: p.grandTotal, status: p.status, createdAt: p.createdAt };
    });

  // Spend by category
  const spendByCategory = {};
  db.purchaseOrders.forEach(po => {
    const rfq = db.rfqs.find(r => r.id === po.rfqId);
    const cat = rfq?.category || 'other';
    spendByCategory[cat] = (spendByCategory[cat] || 0) + po.grandTotal;
  });

  // Monthly trend (last 6 months)
  const monthlyTrend = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const month = d.toLocaleString('default', { month: 'short', year: '2-digit' });
    const start = new Date(d.getFullYear(), d.getMonth(), 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    const value = db.purchaseOrders
      .filter(p => new Date(p.createdAt) >= start && new Date(p.createdAt) <= end)
      .reduce((s, p) => s + p.grandTotal, 0);
    monthlyTrend.push({ month, value, orders: db.purchaseOrders.filter(p => new Date(p.createdAt) >= start && new Date(p.createdAt) <= end).length });
  }

  // Top vendors by value
  const vendorSpend = {};
  db.purchaseOrders.forEach(po => {
    vendorSpend[po.vendorId] = (vendorSpend[po.vendorId] || 0) + po.grandTotal;
  });
  const topVendors = Object.entries(vendorSpend)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([vendorId, totalSpend]) => {
      const vendor = db.vendors.find(v => v.id === vendorId);
      return { vendorId, vendorName: vendor?.companyName, totalSpend, ratingScore: vendor?.ratingScore };
    });

  res.json({
    success: true,
    data: { kpis, recentRFQs, recentPOs, spendByCategory, monthlyTrend, topVendors }
  });
};
