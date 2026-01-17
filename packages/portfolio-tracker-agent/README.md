# Portfolio Tracker Agent

Multi-commodity portfolio performance analytics with P&L tracking, margin utilization, and capital allocation optimization.

## Purpose

Addresses capital stress and allocation challenges facing smaller traders in commodities futures markets by providing robust portfolio management and capital allocation tools.

## Features

- **Multi-Commodity Portfolio Tracking**: Track positions across different commodities
- **Real-Time P&L Calculation**: Calculate profit and loss for individual positions and entire portfolio
- **Margin Utilization Monitoring**: Track margin usage and available capital
- **Capital Allocation Optimization**: Analyze and optimize capital distribution across positions
- **Performance Analytics**: Comprehensive performance metrics and reporting
- **Correlation Analysis**: Analyze correlations across positions to identify risk concentration

## Installation

```bash
# Install dependencies
bun install

# Copy environment configuration
cp .env.example .env

# Edit .env with your configuration
```

## Usage

```bash
# Development mode with auto-reload
bun run dev

# Production mode
bun run start

# Run tests
bun run test

# Type checking
bun run type-check
```

## API Entrypoints

### 1. Add Position
Add a new position to the portfolio.

**Endpoint**: `POST /entrypoints/add-position/invoke`

**Input**:
```json
{
  "symbol": "CLZ24",
  "commodity": "Crude Oil",
  "quantity": 10,
  "entryPrice": 75.50,
  "currentPrice": 76.20,
  "marginRequired": 5000
}
```

### 2. Calculate Portfolio P&L
Calculate profit and loss for the entire portfolio.

**Endpoint**: `POST /entrypoints/calculate-portfolio-pnl/invoke`

**Input**:
```json
{
  "positions": [
    {
      "symbol": "CLZ24",
      "quantity": 10,
      "entryPrice": 75.50,
      "currentPrice": 76.20,
      "contractSize": 1000
    }
  ]
}
```

### 3. Analyze Margin Utilization
Analyze margin usage and available capital.

**Endpoint**: `POST /entrypoints/analyze-margin-utilization/invoke`

**Input**:
```json
{
  "totalCapital": 100000,
  "positions": [
    {
      "symbol": "CLZ24",
      "marginRequired": 5000
    }
  ]
}
```

### 4. Optimize Capital Allocation
Optimize capital distribution across positions.

**Endpoint**: `POST /entrypoints/optimize-capital-allocation/invoke`

**Input**:
```json
{
  "totalCapital": 100000,
  "positions": [
    {
      "symbol": "CLZ24",
      "expectedReturn": 0.08,
      "risk": 0.15,
      "marginRequired": 5000
    }
  ],
  "maxPositionSize": 0.25
}
```

### 5. Generate Performance Report
Generate comprehensive performance analytics.

**Endpoint**: `POST /entrypoints/generate-performance-report/invoke`

**Input**:
```json
{
  "positions": [
    {
      "symbol": "CLZ24",
      "entryPrice": 75.50,
      "currentPrice": 76.20,
      "quantity": 10,
      "contractSize": 1000,
      "entryDate": "2024-01-15"
    }
  ],
  "totalCapital": 100000
}
```

### 6. Analyze Position Correlations
Analyze correlations between positions.

**Endpoint**: `POST /entrypoints/analyze-correlations/invoke`

**Input**:
```json
{
  "positions": [
    {
      "symbol": "CLZ24",
      "commodity": "Crude Oil",
      "returns": [0.02, -0.01, 0.03]
    },
    {
      "symbol": "NGZ24",
      "commodity": "Natural Gas",
      "returns": [0.01, -0.02, 0.04]
    }
  ]
}
```

## Development

This agent is built using the [Lucid Agents SDK](https://docs.lucid.xyz), a TypeScript framework for building and monetizing AI agents.

## License

MIT
