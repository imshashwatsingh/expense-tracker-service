import app from './app.js';
import config from './config/index.js';

const server = app.listen(config.port, () => {
  console.log(`[${new Date().toISOString()}] Server is running on port ${config.port}`);
});

server.on('error', (error) => {
  console.error('Server error:', error);
  process.exitCode = 1;
});

const shutdown = (signal: NodeJS.Signals): void => {
  console.log(`[${new Date().toISOString()}] ${signal} received, shutting down`);

  server.close((error) => {
    if (error) {
      console.error('Error during shutdown:', error);
      process.exitCode = 1;
      return;
    }

    console.log(`[${new Date().toISOString()}] Server closed`);
  });
};

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
