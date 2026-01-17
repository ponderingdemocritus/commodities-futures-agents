import { app } from './lib/agent';

const port = process.env.PORT ? parseInt(process.env.PORT) : 3000;

console.log(`Starting Contango Detector Agent on port ${port}...`);

const server = {
  port,
  fetch: app.fetch,
};

export default server;
