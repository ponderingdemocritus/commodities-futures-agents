# Spread Scout Agent

A Lucid Agent that identifies arbitrage opportunities and profitable spread trades across multiple commodity exchanges with real-time execution signals.

## Overview

The Spread Scout Agent monitors commodity futures prices across multiple exchanges to detect profitable trading opportunities with lower margin requirements. Spread trades typically require only 5-10% margin compared to standard contracts, making them capital-efficient strategies for commodities trading.

## Features

- **Multi-Exchange Price Monitoring** - Track commodity prices across NYMEX, COMEX, ICE, CBOT, LME, and TOCOM
- **Arbitrage Detection** - Identify cross-exchange price discrepancies for the same commodity
- **Calendar Spreads** - Detect contango and backwardation opportunities between contract months
- **Inter-Commodity Spreads** - Find mean-reversion opportunities in commodity ratios (e.g., Gold/Silver, Corn/Wheat)
- **Real-Time Execution Signals** - Get actionable buy/sell signals with confidence scores
- **Profit Potential Calculation** - Estimate profits and required margin for each opportunity

## Installation

```bash
# Install dependencies
bun install

# Build the agent
bun run build

# Run tests
bun run test
```

## Usage

### Basic Usage

```typescript
import { entrypoint } from '@commodities-futures/spread-scout-agent';

// Analyze all opportunities
const result = await entrypoint({});

console.log(`Found ${result.summary.totalOpportunities} opportunities`);
console.log(`Highest profit potential: $${result.summary.highestProfit}`);
console.log(`Lowest margin requirement: ${result.summary.lowestMargin}%`);
```

### Filter by Commodities

```typescript
// Focus on energy commodities
const result = await entrypoint({
  commodities: ['CL', 'NG'],  // Crude Oil and Natural Gas
  minProfitThreshold: 0.01,   // Minimum 1% profit
  maxMarginPercentage: 0.08   // Maximum 8% margin
});
```

### Filter by Exchanges

```typescript
// Only NYMEX opportunities
const result = await entrypoint({
  exchanges: ['NYMEX'],
  includeCalendarSpreads: true,
  includeArbitrage: false
});
```

### Specific Opportunity Types

```typescript
// Only inter-commodity spreads
const result = await entrypoint({
  includeCalendarSpreads: false,
  includeArbitrage: false,
  includeInterCommoditySpreads: true
});
```

## Output Structure

```typescript
{
  opportunities: [
    {
      type: 'calendar' | 'inter-commodity' | 'inter-exchange',
      spread: number,
      profitPotential: number,
      marginRequirement: number,
      marginPercentage: number,
      description: string,
      legs: [
        {
          action: 'buy' | 'sell',
          exchange: string,
          symbol: string,
          price: number,
          contractMonth?: string,
          quantity: number
        }
      ],
      confidence: number,  // 0-1
      timestamp: number
    }
  ],
  arbitrageOpportunities: [...],
  calendarSpreads: [...],
  interCommoditySpreads: [...],
  summary: {
    totalOpportunities: number,
    highestProfit: number,
    lowestMargin: number,
    recommendedTrades: number
  },
  timestamp: number
}
```

## Opportunity Types

### 1. Calendar Spreads

Trade the same commodity on the same exchange but different expiration months.

**Example:**
- Buy March 2024 Crude Oil @ $78.50
- Sell June 2024 Crude Oil @ $79.20
- Spread: $0.70 contango
- Margin: 5% vs 10% for outright position

### 2. Inter-Commodity Spreads

Trade related commodities that historically maintain price ratios.

**Common Pairs:**
- **Gold/Silver** - Historical ratio ~80:1
- **Corn/Wheat** - Historical ratio ~0.78
- **Crude Oil/Natural Gas** - Historical ratio ~27.5
- **Copper/Gold** - Historical ratio ~0.00188

**Example:**
- If Gold/Silver ratio is 85:1 (above historical 80:1)
- Signal: Short gold, long silver
- Expected: Mean reversion back to 80:1

### 3. Inter-Exchange Arbitrage

Same commodity, same contract month, different exchanges.

**Example:**
- Buy Crude Oil on ICE @ $78.75
- Sell Crude Oil on NYMEX @ $78.50
- Pure arbitrage with minimal risk

## Margin Requirements

Spread trades offer significant margin advantages:

| Strategy Type | Typical Margin | Spread Margin | Savings |
|--------------|----------------|---------------|---------|
| Outright Position | 10-15% | - | - |
| Calendar Spread | - | 5-7% | 50% reduction |
| Inter-Commodity | - | 6-8% | 40% reduction |
| Inter-Exchange | - | 7.5% | 25% reduction |

## Execution Signals

The agent provides execution signals based on profit potential and risk:

- **strong_buy** - High confidence, >2% profit potential
- **buy** - Good opportunity, 1-2% profit potential
- **neutral** - Marginal opportunity, 0.5-1% profit
- **sell** - Not recommended
- **strong_sell** - Reverse position recommended

## Supported Commodities

### Energy
- **CL** - Crude Oil (NYMEX, ICE)
- **NG** - Natural Gas (NYMEX, ICE)

### Metals
- **GC** - Gold (COMEX, TOCOM)
- **SI** - Silver (COMEX)
- **HG** - Copper (COMEX, LME)

### Agriculture
- **C** - Corn (CBOT)
- **W** - Wheat (CBOT)
- **S** - Soybeans (CBOT)

## Risk Considerations

1. **Execution Risk** - Spread legs may not fill simultaneously
2. **Basis Risk** - Spreads may widen before narrowing
3. **Rollover Risk** - Contract expiration requires rolling positions
4. **Liquidity Risk** - Some spreads may have limited volume
5. **Exchange Risk** - Different exchanges have different rules

## Best Practices

1. **Start Small** - Test strategies with minimal position sizes
2. **Monitor Margins** - Spreads can widen, requiring additional margin
3. **Use Limit Orders** - Ensure favorable spread pricing
4. **Track Correlations** - Inter-commodity relationships can change
5. **Set Stop Losses** - Even spreads can move against you

## Development

```bash
# Run in development mode
bun run dev

# Type check
bun run type-check

# Clean build artifacts
bun run clean
```

## Testing

The agent includes comprehensive test coverage:

```bash
# Run all tests
bun run test

# Run specific test file
bun test test/arbitrage.test.ts
```

## Production Deployment

In production, replace the mock market data service with real-time data feeds:

1. Connect to exchange APIs (CME, ICE, etc.)
2. Implement WebSocket connections for real-time prices
3. Add data validation and quality checks
4. Implement rate limiting and error handling
5. Add monitoring and alerting

## API Integration

For production use, integrate with:

- **CME Group** - Futures prices and market data
- **ICE Data Services** - Energy and soft commodity data
- **LME** - Base metals data
- **Refinitiv** - Historical ratios and analytics

## License

MIT

## Contributing

Issues and pull requests welcome!

## Disclaimer

This agent is for informational purposes only. Trading futures involves substantial risk of loss. Always consult with a qualified financial advisor before trading.
