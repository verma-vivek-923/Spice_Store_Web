import mongoose from 'mongoose';
import { env } from './env.js';
import { fail } from '../lib/http.js';

let transactionsSupported = false;
const transactionTopology = topology => Boolean(topology?.setName || topology?.msg === 'isdbgrid');

export function assertTransactionTopology(topology) {
  if (!transactionTopology(topology)) {
    throw new Error('MongoDB is running standalone. Configure a replica set or connect through mongos for transactional checkout and shipping; see README.md.');
  }
}

export function requireTransactionDatabase() {
  if (!transactionsSupported) {
    throw fail(409, 'TRANSACTIONS_REQUIRED', 'This action requires a MongoDB replica set. See the local setup instructions in README.md.');
  }
}

// Local catalogue previews also run on standalone MongoDB, where checkout is disabled.
export function catalogueWrite(work) {
  return transactionsSupported ? mongoose.connection.transaction(work) : work(null);
}

export async function connectDatabase() {
  transactionsSupported = false;
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 5000 });
  try {
    const topology = await mongoose.connection.db.admin().command({ hello: 1 });
    if (env.nodeEnv === 'development' && topology.isWritablePrimary && !topology.isreplicaset && !transactionTopology(topology)) {
      console.warn('Standalone MongoDB: catalogue and admin previews are available, but checkout and dispatch require a replica set.');
    } else {
      assertTransactionTopology(topology);
      transactionsSupported = true;
    }
  } catch (error) {
    await mongoose.disconnect();
    throw error;
  }
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}
