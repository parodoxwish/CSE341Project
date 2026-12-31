import { createApp } from './app.mjs';
const { app, db } = createApp({ databasePath: process.env.DATABASE_PATH || undefined });
const port = Number(process.env.PORT || 3410);
const host = process.env.HOST || '127.0.0.1';
const server = app.listen(port, host, (err) => {
  if (err) {
    console.error(
      err.code === 'EADDRINUSE'
        ? `Port ${port} is already in use. Stop the other process or set a different PORT.`
        : `Failed to start DailySteps server: ${err.message}`,
    );
    db.close();
    process.exit(1);
  }
  console.log(`DailySteps is ready at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
});
function stop() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
