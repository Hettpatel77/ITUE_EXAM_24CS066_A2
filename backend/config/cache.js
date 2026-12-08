const NodeCache = require('node-cache');

// Shared in-memory cache with 60-second TTL for frequently read doctor listings
const cache = new NodeCache({ stdTTL: 60, checkperiod: 120 });

const DOCTORS_CACHE_KEY = 'doctors:all';

module.exports = {
  cache,
  DOCTORS_CACHE_KEY,
};
