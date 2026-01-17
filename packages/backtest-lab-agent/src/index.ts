import { app } from './lib/agent';

const port = process.env.PORT ? parseInt(process.env.PORT) : 3000;

console.log(`Starting Backtest Lab Agent on port ${port}...`);
console.log(`Agent provides comprehensive backtesting and validation capabilities:`);
console.log(`  - Historical data backtesting (SMA, RSI strategies)`);
console.log(`  - Performance metrics (Sharpe, drawdown, win rate)`);
console.log(`  - ML model validation with cross-validation`);
console.log(`  - Walk-forward analysis`);
console.log(`  - Monte Carlo simulation`);
console.log(`  - Parameter optimization`);

export default {
  port,
  fetch: app.fetch,
};
