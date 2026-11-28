const axios = require('axios');
const BASE_URL = process.env.USER_SERVICE_URL || 'http://localhost:8082/api/v1/users';
const logger = require('../utils/logger');
const FormData = require('form-data');
const {signUpUser, confirmUser, signInUser, verifyIdToken,} = require('../services/cognitoService');
const http = require('../utils/http');
const normalizeEmail = (e) => (typeof e === 'string' ? e.trim().toLowerCase() : '');
const bad = (res, message) => res.status(400).json({ status: 400, message });

exports.signUp = async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const { password } = req.body;
  if (!email || !password) return bad(res, 'email and password are required');
  try {
    const user = await signUpUser(email, password);
    res.status(201).json({ message: 'Registered. Check your email for the confirmation code.', user });
  } catch (e) {
    res.status(400).json({ status: 400, message: 'Failed to sign up', error: e.message });
  }
};

exports.confirm = async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const { code } = req.body;
  if (!email || !code) return bad(res, 'email and code are required');
  try {
    await confirmUser(email, String(code));
    res.json({ message: 'Email confirmed. You can log in now.' });
  } catch (e) {
    res.status(400).json({ status: 400, message: 'Confirmation failed', error: e.message });
  }
};

exports.signIn = async (req, res, next) => {
  const email = normalizeEmail(req.body.email);
  const { password } = req.body;
  if (!email || !password) return bad(res, 'email and password are required');

  let tokens;
  try {
    tokens = await signInUser(email, password);
  } catch (e) {
    if ((e.code || e.name) === 'UserNotConfirmedException') {
      return res.status(403).json({ status: 403, message: 'Please confirm your email first' });
    }
    return res.status(401).json({ status: 401, message: 'Invalid credentials' });
  }

  try {
    const claims = await verifyIdToken(tokens.idToken);
    const { data: user } = await http.post(`${BASE_URL}/provision`, {
      cognitoId: claims.sub,
      email: claims.email,
    });
    res.json({ ...tokens, user });
  } catch (e) { next(e); }
};

exports.getMe = async (req, res, next) => {
  try {
    res.json((await http.get(`${BASE_URL}/by-cognito/${req.user.sub}`)).data);
  } catch (e) { next(e); }
};

exports.getAllUsers = async (req, res, next) => {
  try { 
    res.json((await http.get(BASE_URL)).data); 
  } catch (error) {
    logger.error(`Error fetching users: ${error.message}`);
    next(error);
  }
};

exports.getUserById = async (req, res, next) => {
  try { 
    logger.info(`Fetching user by ID: ${req.params.id}`);
    res.json((await http.get(`${BASE_URL}/${req.params.id}`)).data); 
    } catch (error) { 
        logger.error(`Error fetching user by ID: ${req.params.id} - ${error.message}`);
        next(error); 
    }
};

exports.createUser = async (req, res, next) => {
  const { cognitoId, email } = req.body;
  if (!cognitoId || !email) {
    return res.status(400).json({ status: 400, message: 'cognitoId and email are required' });
  }
  try {
    const response = await http.post(BASE_URL, { cognitoId, email, role: 'Customer' });
    res.status(201).json(response.data);
  } catch (error) {
    logger.error(`Error creating user: ${error.message}`);
    next(error); }
};

exports.updateUser = async (req, res, next) => {
  const { cognitoId, email } = req.body;
  try {
    const response = await http.put(`${BASE_URL}/${req.params.id}`, { cognitoId, email });
    res.json(response.data);
  } catch (error) { next(error); }
};

exports.deleteUser = async (req, res, next) => {
  try { 
    logger.info(`Deleting user by ID: ${req.params.id}`);
    await http.delete(`${BASE_URL}/${req.params.id}`); res.status(204).send(); 
  } catch (error) { 
    logger.error(`Error deleting user by ID: ${req.params.id} - ${error.message}`);
    next(error); }
};