const axios = require('axios');
const BASE_URL = process.env.PRODUCT_SERVICE_URL || 'http://localhost:8081/api/v1/products';
const logger = require('../utils/logger')
const FormData = require('form-data');
const http = require('../utils/http');


const buildForm = (req) => {
  const form = new FormData();
  for (const key of ['name', 'description', 'price', 'stock']) {
    if (req.body[key] !== undefined) form.append(key, String(req.body[key]));
  }
  if (req.file) {
    form.append('image', req.file.buffer, {
      filename: req.file.originalname,
      contentType: req.file.mimetype,
    });
  }
  return form;
};

exports.getAllProducts = async (req, res, next) => {
  try { res.json((await http.get(BASE_URL)).data); } catch (e) { next(e); }
};

exports.getProductById = async (req, res, next) => {
  try { res.json((await http.get(`${BASE_URL}/${req.params.id}`)).data); } catch (e) { next(e); }
};

exports.createProduct = async (req, res, next) => {
  try {
    const form = buildForm(req);
    const response = await http.post(BASE_URL, form, { headers: form.getHeaders() });
    res.status(201).json(response.data);
  } catch (e) { next(e); }
};
exports.restockProduct = async (req, res, next) => {
  const quantity = Number(req.body.quantity);
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return res.status(400).json({ status: 400, message: 'quantity must be a positive integer' });
  }
  try {
    res.json((await http.post(`${BASE_URL}/${req.params.id}/restock`, { quantity })).data);
  } catch (e) { next(e); }
};
exports.updateProduct = async (req, res, next) => {
  try {
    const form = buildForm(req);
    const response = await http.put(`${BASE_URL}/${req.params.id}`, form, { headers: form.getHeaders() });
    res.json(response.data);
  } catch (e) { next(e); }
};

exports.deleteProduct = async (req, res, next) => {
  try { await http.delete(`${BASE_URL}/${req.params.id}`); res.status(204).send(); } catch (e) { next(e); }
};