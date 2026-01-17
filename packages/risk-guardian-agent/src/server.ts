import { app } from './index';

const port = process.env.PORT ? parseInt(process.env.PORT) : 3000;

console.log(`Starting Risk Guardian Agent server on port ${port}...`);

export default {
  port,
  fetch: app.fetch,
};
