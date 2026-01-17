# Backtest Lab Agent

A production-ready Lucid Agent for comprehensive strategy backtesting with historical data analysis, performance metrics, and ML model validation for trading systems.

## Overview

The Backtest Lab Agent provides a complete backtesting infrastructure for commodities futures trading strategies. It supports multiple backtesting methodologies, performance analysis, parameter optimization, and machine learning model validation.

## Features

### 1. Historical Data Backtesting
- **SMA (Simple Moving Average) Strategy**: Golden cross/death cross signals
- **RSI (Relative Strength Index) Strategy**: Oversold/overbought signals
- Custom strategy support via flexible architecture
- Synthetic data generation for testing

### 2. Performance Metrics
- **Risk Metrics**: Sharpe ratio, maximum drawdown, volatility
- **Return Metrics**: Total P&L, ROI, average win/loss
- **Trade Statistics**: Win rate, profit factor, trade count
- **Equity Curve**: Track portfolio value over time

### 3. ML Model Validation
- Cross-validation framework (k-fold)
- Linear regression baseline model
- Performance metrics: MSE, MAE, R², direction accuracy
- Model quality interpretation

### 4. Walk-Forward Analysis
- Out-of-sample testing methodology
- Parameter optimization per period
- Consistency measurement between in-sample and out-of-sample
- Prevents overfitting through forward testing

### 5. Monte Carlo Simulation
- Strategy robustness assessment
- Risk of loss calculation
- Confidence intervals (5th/95th percentile)
- Distribution analysis (mean, median, std dev)

### 6. Parameter Optimization
- Grid search optimization
- Sharpe ratio maximization
- Comprehensive parameter space exploration
- Top-N results ranking

## Installation

```bash
# Install dependencies
bun install

# Build the agent
bun run build

# Run tests
bun run test

# Start development server
bun run dev
```

## API Entrypoints

### 1. Backtest SMA Strategy

Test a Simple Moving Average crossover strategy.

```bash
POST /entrypoints/backtest-sma/invoke
```

**Request Body:**
```json
{
  "generateSynthetic": true,
  "numBars": 500,
  "initialCapital": 100000,
  "shortPeriod": 20,
  "longPeriod": 50,
  "volatility": 0.02
}
```

**Response:**
```json
{
  "output": {
    "strategy": "SMA Crossover",
    "parameters": {
      "shortPeriod": 20,
      "longPeriod": 50,
      "initialCapital": 100000
    },
    "metrics": {
      "totalTrades": 45,
      "winRate": 55.6,
      "totalPnL": 12500,
      "sharpeRatio": 1.35,
      "maxDrawdown": 3200,
      "maxDrawdownPercent": 3.2,
      "profitFactor": 1.8
    },
    "trades": [...],
    "equityCurve": [...]
  }
}
```

### 2. Backtest RSI Strategy

Test a Relative Strength Index strategy.

```bash
POST /entrypoints/backtest-rsi/invoke
```

**Request Body:**
```json
{
  "generateSynthetic": true,
  "numBars": 500,
  "initialCapital": 100000,
  "period": 14,
  "oversold": 30,
  "overbought": 70
}
```

### 3. Monte Carlo Simulation

Assess strategy robustness through random trade resampling.

```bash
POST /entrypoints/monte-carlo/invoke
```

**Request Body:**
```json
{
  "generateSynthetic": true,
  "numBars": 500,
  "numSimulations": 1000,
  "shortPeriod": 20,
  "longPeriod": 50
}
```

**Response:**
```json
{
  "output": {
    "numSimulations": 1000,
    "results": {
      "mean": 112500,
      "median": 111000,
      "stdDev": 8500,
      "percentile5": 98000,
      "percentile95": 128000,
      "worstCase": 85000,
      "bestCase": 145000
    },
    "interpretation": {
      "expectedReturn": 12.5,
      "riskOfLoss": 15.3
    }
  }
}
```

### 4. Optimize Parameters

Find optimal strategy parameters using grid search.

```bash
POST /entrypoints/optimize-parameters/invoke
```

**Request Body:**
```json
{
  "generateSynthetic": true,
  "numBars": 500,
  "shortRange": [5, 50, 5],
  "longRange": [20, 100, 10]
}
```

**Response:**
```json
{
  "output": {
    "bestParameters": {
      "shortPeriod": 15,
      "longPeriod": 40
    },
    "bestMetrics": {
      "sharpeRatio": 1.85,
      "returnOnCapital": 18.5
    },
    "topResults": [...],
    "totalCombinations": 72
  }
}
```

### 5. Walk-Forward Analysis

Validate strategy with out-of-sample testing.

```bash
POST /entrypoints/walk-forward/invoke
```

**Request Body:**
```json
{
  "generateSynthetic": true,
  "numBars": 1000,
  "inSampleBars": 200,
  "outSampleBars": 50
}
```

**Response:**
```json
{
  "output": {
    "numPeriods": 8,
    "periods": [
      {
        "inSampleReturn": 15.5,
        "outSampleReturn": 12.3,
        "optimizedParams": {
          "shortPeriod": 15,
          "longPeriod": 35
        }
      }
    ],
    "overallMetrics": {
      "avgInSampleReturn": 14.2,
      "avgOutSampleReturn": 11.8,
      "consistency": 83.1
    }
  }
}
```

### 6. Validate ML Model

Cross-validate machine learning prediction models.

```bash
POST /entrypoints/validate-ml-model/invoke
```

**Request Body:**
```json
{
  "generateSynthetic": true,
  "numBars": 500,
  "numFolds": 5,
  "featureWindow": 10
}
```

**Response:**
```json
{
  "output": {
    "validationMetrics": {
      "mse": 0.0012,
      "mae": 0.028,
      "r2": 0.35,
      "directionAccuracy": 58.5
    },
    "interpretation": {
      "modelQuality": "Moderate",
      "directionQuality": "Moderate"
    }
  }
}
```

## Use Cases

### Commodities Trading
- Backtest energy futures strategies (crude oil, natural gas)
- Test agricultural commodity strategies (corn, wheat, soybeans)
- Validate metals trading approaches (gold, silver, copper)

### Strategy Development
- Compare multiple strategy variants
- Optimize entry/exit parameters
- Validate strategy robustness across market conditions

### ML Model Development
- Train and validate predictive models
- Assess model performance before deployment
- Compare ML-based vs rule-based strategies

### Risk Management
- Measure maximum drawdown and tail risk
- Calculate position sizing based on historical volatility
- Assess strategy performance under Monte Carlo scenarios

## Research Context

AI and ML are increasingly prominent in commodities trading. CQG launched their first AI predictive model in 2024 with "extremely high level of predictive success" after extensive ML training. This agent provides the validation framework necessary to develop and test such models.

## Performance Considerations

- **Synthetic Data**: Fast generation for testing (200-1000 bars in milliseconds)
- **Optimization**: Grid search can be computationally intensive with large parameter ranges
- **Monte Carlo**: 1000 simulations typical, up to 10000 supported
- **Walk-Forward**: Memory-efficient sliding window approach

## Best Practices

1. **Use Walk-Forward Analysis**: Prevent overfitting by testing on out-of-sample data
2. **Run Monte Carlo**: Assess strategy robustness before live deployment
3. **Optimize Conservatively**: Avoid over-optimization on in-sample data
4. **Validate ML Models**: Use cross-validation to ensure generalization
5. **Monitor Metrics**: Track Sharpe ratio, max drawdown, and win rate together

## Configuration

Copy `.env.example` to `.env` and configure:

```bash
AGENT_NAME=backtest-lab-agent
AGENT_VERSION=0.1.0
PORT=3000

# Optional: Payment configuration
# PAYMENT_ADDRESS=your-solana-wallet-address
```

## Testing

Comprehensive test suite covering:
- All entrypoints
- Input validation
- Edge cases (no trades, flat prices)
- Metric calculations
- Data generation

```bash
bun test
```

## License

MIT
