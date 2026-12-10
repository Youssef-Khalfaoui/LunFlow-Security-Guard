'use strict';

const { MongoClient } = require('mongodb');
const config = require('./env');
const { ROLES } = require('../security/permissions');

const clients = new Map();
const dbs = new Map();

function buildUri(identity) {
  const password = config.mongo.identities[identity];
  if (!password) {
    throw new Error(`Unknown or unconfigured MongoDB identity: ${identity}`);
  }
  const { host, port, dbName } = config.mongo;
  return `mongodb://${encodeURIComponent(identity)}:${encodeURIComponent(password)}@${host}:${port}/${dbName}?authSource=${dbName}&authMechanism=SCRAM-SHA-256`;
}

async function getDbForIdentity(identity) {
  if (dbs.has(identity)) return dbs.get(identity);
  const opts = {
    maxPoolSize: 5,
    minPoolSize: 0,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  };
  if (config.mongo.tlsEnabled) {
    opts.tls = true;
    opts.tlsCAFile = config.mongo.tlsCAFile;
  }
  const client = new MongoClient(buildUri(identity), opts);
  await client.connect();
  const db = client.db(config.mongo.dbName);
  clients.set(identity, client);
  dbs.set(identity, db);
  return db;
}

function getIdentityForRole(role) {
  const def = ROLES[role];
  if (!def) throw new Error(`Invalid application role: ${role}`);
  return def.mongoIdentity;
}

async function getDbForRole(role) {
  return getDbForIdentity(getIdentityForRole(role));
}

async function getAuthDb() {
  return getDbForIdentity('lf_auth_service');
}

async function getAuditWriterDb() {
  return getDbForIdentity('lf_audit_writer');
}

async function verifyCorePools() {

  const authDb = await getAuthDb();
  await authDb.command({ ping: 1 });
  const auditDb = await getAuditWriterDb();
  await auditDb.command({ ping: 1 });
}

async function closeAllPools() {
  const tasks = [];
  for (const client of clients.values()) {
    tasks.push(client.close().catch(() => {}));
  }
  await Promise.all(tasks);
  clients.clear();
  dbs.clear();
}

module.exports = {
  getDbForIdentity,
  getDbForRole,
  getIdentityForRole,
  getAuthDb,
  getAuditWriterDb,
  verifyCorePools,
  closeAllPools,
};
