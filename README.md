# Commodities Futures Agents

A comprehensive suite of 10 production-ready Lucid Agents for commodities futures trading.

## Overview

This monorepo contains specialized AI agents designed to automate and enhance various aspects of commodities futures trading, from risk management to market intelligence.

## Agents

1. **risk-guardian-agent** - Automated position sizing and stop-loss management
2. **spread-scout-agent** - Arbitrage and spread trading opportunity detection
3. **margin-sentinel-agent** - Margin monitoring and loss limit enforcement
4. **contango-detector-agent** - Term structure analysis for optimal timing
5. **weather-impact-agent** - Weather-based agricultural commodity predictions
6. **cftc-compliance-agent** - Automated regulatory compliance and reporting
7. **volatility-advisor-agent** - Real-time volatility tracking and recommendations
8. **portfolio-tracker-agent** - Multi-commodity portfolio analytics
9. **news-pulse-agent** - Market news aggregation and sentiment analysis
10. **backtest-lab-agent** - Strategy backtesting and validation engine

## Installation

```bash
# Install dependencies for all agents
bun install

# Build all agents
bun run build

# Run tests
bun run test
```

## Development

Each agent is located in `packages/<agent-name>` and can be developed independently.

## License

MIT
