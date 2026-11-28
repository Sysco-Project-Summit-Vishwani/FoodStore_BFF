require('dotenv').config();  
const express = require('express');
const cors = require('cors');
const productRoutes = require('./src/routes/productRoutes');
const userRoutes = require('./src/routes/userRoutes');
const cartRoutes = require('./src/routes/cartRoutes');
const orderRoutes = require('./src/routes/orderRoutes');
const errorHandler = require('./src/middlewares/errorHandler');

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:9000').split(',');

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    const err = new Error('Origin not allowed by CORS');
    err.status = 403;
    return callback(err);
  },
  credentials: true,
};

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors(corsOptions));
app.use(express.json());

app.use('/api/products', productRoutes);
app.use('/api/users', userRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use((req, res) => res.status(404).json({ status: 404, message: 'Not found' }));
app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => console.log(`BFF layer running on http://localhost:${PORT}`))
     .on('error', (err) => console.error('Failed to start server:', err));
}

module.exports = app;