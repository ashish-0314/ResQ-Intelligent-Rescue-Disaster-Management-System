const http = require('http');
const env = require('./config/env');
const { connectDB, isTransactionSupported } = require('./config/db');
const { createApp } = require('./app');
const { initializeSocket } = require('./sockets/socketManager');

async function startServer() {
  try {
    await connectDB();
    console.log(
      `[ResQ] Connected to MongoDB (${env.mongoUri}) | ACID Transactions: ${
        isTransactionSupported() ? 'ReplicaSet Enabled' : 'Standalone Atomic Fallback'
      }`
    );

    const app = createApp();
    const server = http.createServer(app);
    initializeSocket(server);

    server.listen(env.port, () => {
      console.log(`[ResQ] API & Socket.IO server listening on http://localhost:${env.port}`);
      console.log(`[ResQ] OpenAPI Swagger Docs available at http://localhost:${env.port}/api/docs`);
    });

    const shutdown = () => {
      console.log('[ResQ] Shutting down server...');
      server.close(() => process.exit(0));
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('[ResQ] Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
