import { app } from "./agent";

const port = process.env.PORT ? parseInt(process.env.PORT) : 3000;

console.log(`Starting Margin Sentinel Agent on port ${port}...`);

export default {
  port,
  fetch: app.fetch,
};

// Re-export types and utilities for library usage
export * from "./types";
export { MarginMonitor } from "./margin-monitor";
