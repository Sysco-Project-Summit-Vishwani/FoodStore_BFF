const axios = require('axios');
const BASE_URL = process.env.USER_SERVICE_URL || 'http://localhost:8082/api/v1/users';
const logger = require('../utils/logger');
const FormData = require('form-data');
const { signUpUser, signInUser } = require('../services/cognitoService');

const fs = require('fs');


exports.signUp = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'email and password are required' });
  }
  try {
    const user = await signUpUser(email, password);
    res.status(201).json({ message: 'User registered successfully', user });
  } catch (error) {
    res.status(400).json({ message: 'Failed to sign up', error: error.message });
  }
};

exports.signIn = async (req, res) => {
  const { email, password } = req.body;
  try {
    const tokens = await signInUser(email, password);
    res.status(200).json(tokens);
  } catch (error) {
    res.status(401).json({ message: 'Invalid credentials', error: error.message });
  }
};

exports.getAllUsers = async (req, res, next) => {
    try {
        const response = await axios.get(`${BASE_URL}`);
        res.json(response.data);
    } catch (error) {
        logger.error(`Error fetching users: ${error.message}`);
        next(error);
    }
};


exports.getUserById = async (req, res, next) => {
    const { id } = req.params;
    try {
        const response = await axios.get(`${BASE_URL}/${id}`);
        res.json(response.data);
    } catch (error) {
        logger.error(`Error fetching user by ID: ${id} - ${error.message}`);
        next(error);
    }
};


exports.createUser = async (req, res, next) => {
    try {
        const formData = new FormData();
        const { userGroup } = req.user;
        if (!userGroup.includes('Admin')) {
            return res.status(403).json({ message: 'Forbidden: Admins only' });
          }
        
        formData.append('username', req.body.username);
        formData.append('userId', req.body.userId);
        formData.append('cognitoId', req.body.cognitoId);
        try{
            const response = await axios.post(`${BASE_URL}`, formData, {
                headers: {
                    ...formData.getHeaders(),
                },
            });
        }catch(error){
            logger.error(`Error creating user: ${error.message}`);
            next(error);
        }
        
        res.status(201).json(response.data);
    } catch (error) {
        logger.error(`Error creating user: ${error.message}`);
        next(error);
    }
};


exports.updateUser = async (req, res, next) => {
    const { id } = req.params;
    try {
        const formData = new FormData();


        formData.append('username', req.body.username);
        formData.append('userId', req.body.userId);

        const response = await axios.put(`${BASE_URL}/${id}`, formData, {
            headers: {
                ...formData.getHeaders(),
            },
        });
        res.json(response.data);
    } catch (error) {
        logger.error(`Error updating user by ID: ${id} - ${error.message}`);
        next(error);
    }
};


exports.deleteUser = async (req, res, next) => {
    const { id } = req.params;
    const { userGroup } = req.user;

    if (!userGroup.includes('Admin')) {
        return res.status(403).json({ message: 'Forbidden: Admins only' });
    }
    try {
        await axios.delete(`${BASE_URL}/${id}`);
        res.status(204).send();
    } catch (error) {
        logger.error(`Error deleting user by ID: ${id} - ${error.message}`);
        next(error);
    }
};

exports.getUserDetails = async (req, res) => {
    try {
      const { userId, cognitoId } = req.user; 
  
      const response = await axiosInstance.post('/process-user', {
        userId,
        cognitoId
      });
  
      return res.json(response.data);
    } catch (error) {
      return res.status(500).json({ message: 'Error processing user' });
    }
  };
