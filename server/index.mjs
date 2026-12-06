import { createApp } from './app.mjs';
const { app, db } = createApp();
const server = app.listen(Number(process.env.PORT || 3410), process.env.HOST || '127.0.0.1', () =>
  console.log(`DailySteps is ready at http://localhost:${process.env.PORT || 3410}`),
);
function stop() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
