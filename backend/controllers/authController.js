const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const SALT_ROUNDS = 10;

/**
 * Generates a signed JWT containing user id and role with a 1-hour expiry.
 */
function signToken(user) {
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

/**
 * Formats safe user payload without password hash.
 */
function formatUserResponse(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
  };
}

/**
 * POST /api/v1/auth/register
 * Registers a new patient account. Any role sent by the client is ignored.
 */
async function register(req, res, next) {
  try {
    const { name, email, password, phone } = req.body;

    if (!password || String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const hashedPassword = await bcrypt.hash(String(password), SALT_ROUNDS);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      phone,
      role: 'patient', // Enforced server-side regardless of client payload
    });

    const token = signToken(user);

    return res.status(201).json({
      success: true,
      message: 'Patient registered successfully.',
      token,
      user: formatUserResponse(user),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/v1/auth/login
 * Authenticates user credentials and returns a 1-hour JWT.
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select(
      '+password'
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await bcrypt.compare(String(password), user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = signToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: formatUserResponse(user),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  register,
  login,
};
