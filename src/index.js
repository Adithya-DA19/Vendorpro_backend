const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
require('dotenv').config();

const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: '*', methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], allowedHeaders: ['Content-Type', 'Authorization'] }));
app.use(express.json({ limit: '10mb' }));
app.use(morgan('dev'));

app.use('/api', routes);

app.get('/health', (req, res) => res.json({ status: 'ok', message: 'VendorPro API running', timestamp: new Date().toISOString() }));

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Internal server error', error: err.message });
});

app.listen(PORT, () => {
  console.log(`\n🚀 VendorPro API running on http://localhost:${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/health`);
  console.log(`\nDefault credentials:`);
  console.log(`  Admin: admin@vendorpro.com / admin123`);
  console.log(`  Manager: procurement@vendorpro.com / manager123\n`);
});

module.exports = app;
