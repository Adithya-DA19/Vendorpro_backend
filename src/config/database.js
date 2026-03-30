// In-Memory Database - simulates a full relational DB
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');

const db = {
  users: [],
  vendors: [],
  vendorDocuments: [],
  vendorEvaluations: [],
  rfqs: [],
  rfqVendors: [],
  quotations: [],
  quotationItems: [],
  purchaseOrders: [],
  poItems: [],
  invoices: [],
  invoiceItems: [],
  goodsReceipts: [],
  inventoryItems: [],
  negotiations: [],
  approvalWorkflows: [],
  payments: []
};

// Seed initial data
function seedDatabase() {
  const adminId = uuidv4();
  const hashedPwd = bcrypt.hashSync('admin123', 10);

  db.users.push({
    id: adminId,
    name: 'Admin User',
    email: 'admin@vendorpro.com',
    password: hashedPwd,
    role: 'admin',
    createdAt: new Date().toISOString()
  });

  db.users.push({
    id: uuidv4(),
    name: 'Procurement Manager',
    email: 'procurement@vendorpro.com',
    password: bcrypt.hashSync('manager123', 10),
    role: 'manager',
    createdAt: new Date().toISOString()
  });

  // Sample vendors
  const vendorCategories = ['raw_material', 'services', 'equipment', 'logistics', 'IT'];
  const vendorNames = [
    'Tata Steel Supplies', 'Infosys IT Services', 'Mahindra Logistics',
    'Reliance Raw Materials', 'Wipro Tech Solutions', 'HDFC Finance Services',
    'Bajaj Equipment Co.', 'L&T Construction'
  ];

  vendorNames.forEach((name, i) => {
    const vendorId = uuidv4();
    db.vendors.push({
      id: vendorId,
      companyName: name,
      contactPerson: `Contact Person ${i + 1}`,
      email: `vendor${i + 1}@example.com`,
      phone: `+91-9${String(800000000 + i).substring(1)}`,
      address: `${100 + i} Industrial Area, Mumbai, Maharashtra`,
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: `40000${i}`,
      country: 'India',
      gstNumber: `27AABCT${3518 + i}K1Z${i}`,
      panNumber: `AABCT${3518 + i}K`,
      category: vendorCategories[i % vendorCategories.length],
      bankName: 'State Bank of India',
      bankAccountNo: `SBI${String(100000000 + i * 123456)}`,
      ifscCode: `SBIN000${1000 + i}`,
      status: i < 6 ? 'approved' : (i === 6 ? 'pending' : 'blacklisted'),
      ratingScore: Math.round((3.5 + Math.random() * 1.5) * 10) / 10,
      performanceScore: Math.round((70 + Math.random() * 30)),
      onTimeDelivery: Math.round(75 + Math.random() * 25),
      qualityScore: Math.round(80 + Math.random() * 20),
      totalOrders: Math.floor(10 + Math.random() * 50),
      totalValue: Math.floor(500000 + Math.random() * 5000000),
      preQualified: i < 5,
      blacklistReason: i === 7 ? 'Repeated quality failures and payment disputes' : null,
      createdAt: new Date(Date.now() - (30 - i) * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString()
    });
  });

  // Sample RFQs
  const rfqData = [
    { title: 'Steel Rods Q1 2026', category: 'raw_material', status: 'closed' },
    { title: 'IT Infrastructure Upgrade', category: 'IT', status: 'open' },
    { title: 'Logistics Services Contract', category: 'logistics', status: 'evaluation' },
    { title: 'Office Equipment Purchase', category: 'equipment', status: 'draft' }
  ];

  rfqData.forEach((rfq, i) => {
    const rfqId = uuidv4();
    db.rfqs.push({
      id: rfqId,
      rfqNumber: `RFQ-2026-${String(i + 1).padStart(4, '0')}`,
      title: rfq.title,
      description: `Detailed requirements for ${rfq.title}`,
      category: rfq.category,
      specifications: `Technical specifications for ${rfq.title}`,
      quantity: 100 + i * 50,
      unit: 'units',
      estimatedBudget: 500000 + i * 200000,
      submissionDeadline: new Date(Date.now() + (10 + i * 5) * 24 * 60 * 60 * 1000).toISOString(),
      deliveryDate: new Date(Date.now() + (30 + i * 10) * 24 * 60 * 60 * 1000).toISOString(),
      paymentTerms: '30 days net',
      status: rfq.status,
      createdBy: adminId,
      createdAt: new Date(Date.now() - i * 7 * 24 * 60 * 60 * 1000).toISOString()
    });

    // Assign vendors to RFQ
    db.vendors.slice(0, 4).forEach(v => {
      db.rfqVendors.push({
        id: uuidv4(),
        rfqId,
        vendorId: v.id,
        sentAt: new Date(Date.now() - i * 7 * 24 * 60 * 60 * 1000).toISOString(),
        viewed: Math.random() > 0.3,
        responded: Math.random() > 0.5
      });
    });

    // Add quotations for closed/evaluation RFQs
    if (rfq.status === 'closed' || rfq.status === 'evaluation') {
      db.vendors.slice(0, 3).forEach((v, vi) => {
        const qId = uuidv4();
        const basePrice = 1000 + vi * 100;
        db.quotations.push({
          id: qId,
          quotationNumber: `QT-2026-${String(i * 3 + vi + 1).padStart(4, '0')}`,
          rfqId,
          vendorId: v.id,
          totalAmount: basePrice * (100 + i * 50),
          taxAmount: basePrice * (100 + i * 50) * 0.18,
          grandTotal: basePrice * (100 + i * 50) * 1.18,
          validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          deliveryDays: 15 + vi * 5,
          paymentTerms: `${30 + vi * 15} days net`,
          warranty: `${12 + vi * 6} months`,
          notes: `Best quality guaranteed. ${vi === 0 ? 'Lowest price offer.' : ''}`,
          status: rfq.status === 'closed' ? (vi === 0 ? 'accepted' : 'rejected') : 'submitted',
          isRecommended: vi === 0,
          createdAt: new Date(Date.now() - (i + 1) * 5 * 24 * 60 * 60 * 1000).toISOString()
        });

        // Items
        for (let k = 0; k < 3; k++) {
          db.quotationItems.push({
            id: uuidv4(),
            quotationId: qId,
            description: `Item ${k + 1} for ${rfq.title}`,
            quantity: 30 + k * 20,
            unit: 'pcs',
            unitPrice: basePrice + k * 50,
            totalPrice: (basePrice + k * 50) * (30 + k * 20),
            hsnCode: `8${5000 + k}`,
            gstRate: 18
          });
        }
      });
    }
  });

  // Sample Purchase Orders
  const approvedQuotations = db.quotations.filter(q => q.status === 'accepted');
  approvedQuotations.forEach((q, i) => {
    const poId = uuidv4();
    db.purchaseOrders.push({
      id: poId,
      poNumber: `PO-2026-${String(i + 1).padStart(4, '0')}`,
      rfqId: q.rfqId,
      quotationId: q.id,
      vendorId: q.vendorId,
      totalAmount: q.totalAmount,
      taxAmount: q.taxAmount,
      grandTotal: q.grandTotal,
      deliveryDate: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString(),
      paymentTerms: q.paymentTerms,
      status: i === 0 ? 'delivered' : 'approved',
      approvedBy: adminId,
      approvedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      digitalSignature: `SIG-${adminId.substring(0, 8)}`,
      createdAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString()
    });

    // Create invoice for delivered PO
    if (i === 0) {
      const invId = uuidv4();
      db.invoices.push({
        id: invId,
        invoiceNumber: `INV-2026-${String(i + 1).padStart(4, '0')}`,
        poId,
        vendorId: q.vendorId,
        subtotal: q.totalAmount,
        cgst: q.taxAmount / 2,
        sgst: q.taxAmount / 2,
        igst: 0,
        tdsAmount: q.totalAmount * 0.01,
        totalTax: q.taxAmount,
        grandTotal: q.grandTotal,
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        paymentTerms: '30 days net',
        status: 'approved',
        paymentStatus: 'pending',
        budgetCode: `BDG-2026-${String(i + 1).padStart(3, '0')}`,
        createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
      });
    }
  });

  // Inventory items
  ['Steel Rods', 'Copper Wire', 'Plastic Granules', 'Lubricant Oil', 'Packaging Material'].forEach((item, i) => {
    db.inventoryItems.push({
      id: uuidv4(),
      name: item,
      sku: `SKU-${String(1000 + i)}`,
      category: 'raw_material',
      currentStock: Math.floor(100 + Math.random() * 900),
      unit: 'kg',
      reorderLevel: 100,
      lastReceivedDate: new Date(Date.now() - i * 10 * 24 * 60 * 60 * 1000).toISOString(),
      qualityStatus: i < 4 ? 'approved' : 'under_review',
      location: `Warehouse A, Rack ${i + 1}`
    });
  });

  console.log('✅ Database seeded successfully');
}

seedDatabase();

module.exports = db;
