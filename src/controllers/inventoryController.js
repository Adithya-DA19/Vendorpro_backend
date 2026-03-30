const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');

exports.getInventory = (req, res) => {
  const { category, qualityStatus } = req.query;
  let items = [...db.inventoryItems];
  if (category) items = items.filter(i => i.category === category);
  if (qualityStatus) items = items.filter(i => i.qualityStatus === qualityStatus);
  res.json({ success: true, data: items });
};

exports.receiveGoods = (req, res) => {
  const { poId, items, receivedDate, notes } = req.body;
  if (!poId || !items?.length)
    return res.status(400).json({ success: false, message: 'PO and items required' });

  const po = db.purchaseOrders.find(p => p.id === poId);
  if (!po) return res.status(404).json({ success: false, message: 'PO not found' });

  const receipt = {
    id: uuidv4(), poId,
    vendorId: po.vendorId,
    items, receivedDate: receivedDate || new Date().toISOString(),
    qualityStatus: 'pending_inspection',
    notes, receivedBy: req.user.id,
    createdAt: new Date().toISOString()
  };
  db.goodsReceipts.push(receipt);

  // Update PO status
  const idx = db.purchaseOrders.findIndex(p => p.id === poId);
  db.purchaseOrders[idx].status = 'delivered';
  db.purchaseOrders[idx].deliveredAt = new Date().toISOString();

  // Update inventory
  items.forEach(item => {
    const invIdx = db.inventoryItems.findIndex(i => i.sku === item.sku || i.name === item.name);
    if (invIdx !== -1) {
      db.inventoryItems[invIdx].currentStock += item.quantity;
      db.inventoryItems[invIdx].lastReceivedDate = new Date().toISOString();
    } else {
      db.inventoryItems.push({
        id: uuidv4(), name: item.name, sku: item.sku || `SKU-${Date.now()}`,
        category: 'raw_material', currentStock: item.quantity,
        unit: item.unit || 'pcs', reorderLevel: 50,
        lastReceivedDate: new Date().toISOString(),
        qualityStatus: 'under_review', location: 'Receiving Area'
      });
    }
  });

  res.status(201).json({ success: true, data: receipt, message: 'Goods received successfully' });
};

exports.qualityCheck = (req, res) => {
  const { receiptId } = req.params;
  const { status, remarks, items } = req.body;

  const idx = db.goodsReceipts.findIndex(r => r.id === receiptId);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Receipt not found' });

  db.goodsReceipts[idx].qualityStatus = status;
  db.goodsReceipts[idx].qualityRemarks = remarks;
  db.goodsReceipts[idx].qualityCheckedBy = req.user.id;
  db.goodsReceipts[idx].qualityCheckedAt = new Date().toISOString();

  res.json({ success: true, data: db.goodsReceipts[idx] });
};

exports.processReturn = (req, res) => {
  const { receiptId, items, reason, returnDate } = req.body;
  if (!receiptId || !items?.length || !reason)
    return res.status(400).json({ success: false, message: 'Receipt, items, and reason required' });

  const returnEntry = {
    id: uuidv4(), receiptId,
    items, reason, returnDate: returnDate || new Date().toISOString(),
    status: 'initiated', processedBy: req.user.id,
    createdAt: new Date().toISOString()
  };

  // Deduct from inventory
  items.forEach(item => {
    const invIdx = db.inventoryItems.findIndex(i => i.name === item.name);
    if (invIdx !== -1) {
      db.inventoryItems[invIdx].currentStock = Math.max(0, db.inventoryItems[invIdx].currentStock - item.quantity);
    }
  });

  res.status(201).json({ success: true, data: returnEntry, message: 'Return processed' });
};

exports.getGoodsReceipts = (req, res) => {
  const receipts = db.goodsReceipts.map(r => {
    const po = db.purchaseOrders.find(p => p.id === r.poId);
    const vendor = po ? db.vendors.find(v => v.id === po.vendorId) : null;
    return { ...r, po, vendor };
  });
  res.json({ success: true, data: receipts });
};
