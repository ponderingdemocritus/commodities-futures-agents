import { app } from './lib/agent';

const port = process.env.PORT ? parseInt(process.env.PORT) : 3000;

console.log(`Starting Portfolio Tracker Agent on port ${port}...`);

export default {
  port,
  fetch: app.fetch,
} as const;
