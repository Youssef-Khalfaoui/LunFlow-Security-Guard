'use strict';

/**
 * Idempotent migration script to encrypt existing plaintext salary/payroll fields
 * at rest in MongoDB using AES-256-GCM.
 *
 * Usage: node scripts/encrypt-existing-data.js
 */
const { MongoClient } = require('mongodb');
const config = require('../src/config/env');
const { isEncrypted, encryptFields, SENSITIVE_FIELDS } = require('../src/security/crypto');

async function migrateCollection(db, collName, fields) {
  const coll = db.collection(collName);
  const cursor = coll.find({});
  let scanned = 0;
  let updated = 0;

  for await (const doc of cursor) {
    scanned += 1;
    const needsEncryption = fields.some(
      (f) => doc[f] !== undefined && doc[f] !== null && !isEncrypted(doc[f])
    );
    if (!needsEncryption) continue;

    const encrypted = encryptFields(doc, collName, fields, doc._id);
    const $set = {};
    for (const f of fields) {
      if (encrypted[f] !== undefined) $set[f] = encrypted[f];
    }
    await coll.updateOne({ _id: doc._id }, { $set });
    updated += 1;
  }

  console.log(`  ${collName}: scanned=${scanned}, encrypted=${updated}`);
}

(async () => {
  const rootUser = process.env.MONGO_ROOT_USERNAME;
  const rootPass = process.env.MONGO_ROOT_PASSWORD;
  if (!rootUser || !rootPass) {
    throw new Error('MONGO_ROOT_USERNAME and MONGO_ROOT_PASSWORD must be set in .env');
  }

  const uri = `mongodb://${encodeURIComponent(rootUser)}:${encodeURIComponent(rootPass)}@${config.mongo.host}:${config.mongo.port}/admin`;
  const client = new MongoClient(uri, {
    tls: config.mongo.tlsEnabled,
    tlsCAFile: config.mongo.tlsEnabled ? config.mongo.tlsCAFile : undefined,
  });

  try {
    await client.connect();
    const db = client.db(config.mongo.dbName);
    console.log(`Encrypting sensitive fields in ${config.mongo.dbName}...`);
    for (const [collName, fields] of Object.entries(SENSITIVE_FIELDS)) {
      await migrateCollection(db, collName, fields);
    }
    console.log('Migration complete.');
  } finally {
    await client.close();
  }
})();
