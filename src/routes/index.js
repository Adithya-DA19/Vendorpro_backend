const express = require('express');
const router = express.Router();

const authCtrl = require('../controllers/authController');
const vendorCtrl = require('../controllers/vendorController');
const quotationCtrl = require('../controllers/quotationController');
const poCtrl = require('../controllers/poController');
const invoiceCtrl = require('../controllers/invoiceController');
const inventoryCtrl = require('../controllers/inventoryController');
const dashboardCtrl = require('../controllers/dashboardController');
const { authenticate, authorize } = require('../middleware/auth');

// Auth
router.post('/auth/login', authCtrl.login);
router.post('/auth/register', authCtrl.register);
router.get('/auth/me', authenticate, authCtrl.me);

// Dashboard
router.get('/dashboard', authenticate, dashboardCtrl.getDashboard);

// Vendors
router.get('/vendors/stats', authenticate, vendorCtrl.getStats);
router.get('/vendors', authenticate, vendorCtrl.getVendors);
router.post('/vendors', authenticate, vendorCtrl.createVendor);
router.get('/vendors/:id', authenticate, vendorCtrl.getVendor);
router.put('/vendors/:id', authenticate, vendorCtrl.updateVendor);
router.post('/vendors/:id/approve', authenticate, authorize('admin', 'manager'), vendorCtrl.approveVendor);
router.post('/vendors/:id/blacklist', authenticate, authorize('admin'), vendorCtrl.blacklistVendor);
router.post('/vendors/:id/evaluate', authenticate, vendorCtrl.evaluateVendor);

// RFQs
router.get('/rfqs', authenticate, quotationCtrl.getRFQs);
router.post('/rfqs', authenticate, quotationCtrl.createRFQ);
router.get('/rfqs/:id', authenticate, quotationCtrl.getRFQ);
router.post('/rfqs/:id/send', authenticate, quotationCtrl.sendRFQ);
router.post('/rfqs/:id/close', authenticate, quotationCtrl.closeRFQ);
router.get('/rfqs/:rfqId/compare', authenticate, quotationCtrl.compareQuotations);

// Quotations
router.get('/quotations', authenticate, quotationCtrl.getQuotations);
router.post('/quotations', authenticate, quotationCtrl.submitQuotation);
router.post('/quotations/:id/accept', authenticate, quotationCtrl.acceptQuotation);
router.get('/quotations/:quotationId/negotiations', authenticate, quotationCtrl.getNegotiations);
router.post('/negotiations', authenticate, quotationCtrl.addNegotiation);

// Purchase Orders
router.get('/purchase-orders/stats', authenticate, poCtrl.getPOStats);
router.get('/purchase-orders', authenticate, poCtrl.getPurchaseOrders);
router.post('/purchase-orders', authenticate, poCtrl.createPO);
router.get('/purchase-orders/:id', authenticate, poCtrl.getPurchaseOrder);
router.post('/purchase-orders/:id/approve', authenticate, authorize('admin', 'manager'), poCtrl.approvePO);
router.patch('/purchase-orders/:id/status', authenticate, poCtrl.updatePOStatus);

// Invoices
router.get('/invoices/stats', authenticate, invoiceCtrl.getInvoiceStats);
router.get('/invoices', authenticate, invoiceCtrl.getInvoices);
router.post('/invoices', authenticate, invoiceCtrl.createInvoice);
router.get('/invoices/:id', authenticate, invoiceCtrl.getInvoice);
router.post('/invoices/:id/approve', authenticate, authorize('admin', 'manager'), invoiceCtrl.approveInvoice);
router.post('/invoices/:id/payment', authenticate, invoiceCtrl.schedulePayment);

// Inventory
router.get('/inventory', authenticate, inventoryCtrl.getInventory);
router.post('/inventory/receive', authenticate, inventoryCtrl.receiveGoods);
router.post('/inventory/quality-check/:receiptId', authenticate, inventoryCtrl.qualityCheck);
router.post('/inventory/return', authenticate, inventoryCtrl.processReturn);
router.get('/inventory/receipts', authenticate, inventoryCtrl.getGoodsReceipts);

module.exports = router;
