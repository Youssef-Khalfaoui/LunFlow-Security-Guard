'use strict';
const config = require('./config/env');
const { createApp } = require('./app');
const { verifyCorePools, closeAllPools } = require('./config/mongoPools');

async function main() {
  await verifyCorePools();
  const app = createApp();
  const server = app.listen(config.apiPort, '127.0.0.1', () => {
    console.log(`Lunflow SecureData API listening on http://127.0.0.1:${config.apiPort} (${config.nodeEnv})`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await closeAllPools();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start Lunflow SecureData API:', err.message);
  process.exit(1);
});
