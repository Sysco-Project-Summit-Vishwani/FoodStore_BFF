const http = require('../utils/http');

const BASE_URL = process.env.CART_SERVICE_URL || 'http://localhost:8083/api/v1/carts';

// The user id comes from the verified token only.
const asUser = (req) => ({ headers: { 'X-User-Id': req.user.sub } });

const positiveInt = (v) => Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null;
const bad = (res, message) => res.status(400).json({ status: 400, message });

exports.getCart = async (req, res, next) => {
  try { res.json((await http.get(BASE_URL, asUser(req))).data); } catch (e) { next(e); }
};

exports.addItem = async (req, res, next) => {
  const productId = positiveInt(req.body.productId);
  const quantity = positiveInt(req.body.quantity);
  if (!productId || !quantity) return bad(res, 'productId and a positive quantity are required');
  try { res.json((await http.post(`${BASE_URL}/items`, { productId, quantity }, asUser(req))).data); }
  catch (e) { next(e); }
};

exports.setQuantity = async (req, res, next) => {
  const productId = positiveInt(req.params.productId);
  const quantity = positiveInt(req.body.quantity);
  if (!productId || !quantity) return bad(res, 'a valid product and a positive quantity are required');
  try { res.json((await http.put(`${BASE_URL}/items/${productId}`, { quantity }, asUser(req))).data); }
  catch (e) { next(e); }
};

exports.removeItem = async (req, res, next) => {
  const productId = positiveInt(req.params.productId);
  if (!productId) return bad(res, 'a valid product is required');
  try { await http.delete(`${BASE_URL}/items/${productId}`, asUser(req)); res.status(204).send(); }
  catch (e) { next(e); }
};

exports.clear = async (req, res, next) => {
  try { await http.delete(BASE_URL, asUser(req)); res.status(204).send(); } catch (e) { next(e); }
};