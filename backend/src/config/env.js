import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const requiredInProduction = ['MONGODB_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
if (process.env.NODE_ENV === 'production') for (const name of requiredInProduction) if (!process.env[name]) throw new Error(`${name} is required in production`);

export function parseAllowedOrigins(value) {
  return value.split(',').map(entry => {
    const trimmed = entry.trim();
    if (!trimmed) throw new Error('ALLOWED_ORIGINS must contain non-empty HTTP(S) origins');
    let url;
    try { url = new URL(trimmed); } catch { throw new Error('ALLOWED_ORIGINS must contain valid HTTP(S) origins'); }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new Error('ALLOWED_ORIGINS must contain HTTP(S) origins without paths, credentials, queries, or fragments');
    }
    return url.origin;
  });
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development', port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/spice_store?replicaSet=rs0',
  accessSecret: process.env.JWT_ACCESS_SECRET || 'development-access-secret-change-me',
  refreshSecret: process.env.JWT_REFRESH_SECRET || 'development-refresh-secret-change-me',
  refreshExpiry: process.env.JWT_REFRESH_EXPIRY || '7d',
  allowedOrigins: parseAllowedOrigins(process.env.ALLOWED_ORIGINS || 'http://localhost:5173'),
  customerUrl: process.env.CUSTOMER_APP_URL || 'http://localhost:5173', adminUrl: process.env.ADMIN_APP_URL || 'http://localhost:5173',
  razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
};
