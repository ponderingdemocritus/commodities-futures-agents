# Weather Impact Agent

A Lucid Agent that tracks weather patterns and forecasts to predict agricultural commodity price movements and generate trading alerts.

## Overview

This agent monitors weather conditions in key agricultural regions to identify potential impacts on commodity prices. It analyzes historical weather-price correlations, tracks growing seasons, and provides alerts for natural disasters and extreme weather events.

## Key Features

- **Weather Pattern Tracking**: Monitor weather conditions in major agricultural regions worldwide
- **Forecast Impact Analysis**: Analyze weather forecasts and predict their impact on commodity prices
- **Historical Correlation**: Track historical relationships between weather patterns and price movements
- **Growing Season Monitoring**: Monitor critical growing periods for major agricultural commodities
- **Natural Disaster Alerts**: Real-time alerts for droughts, floods, hurricanes, and other extreme weather events

## Research Context

The 2024 cocoa market demonstrated the critical importance of weather tracking for agricultural commodities. West African weather conditions drove cocoa prices to record highs, highlighting the need for systematic weather monitoring in commodity trading.

## Agent Entrypoints

### `analyzeWeatherImpact`

Analyzes current and forecasted weather conditions for a specific commodity and region.

**Parameters:**
- `commodity`: The agricultural commodity to analyze (e.g., "cocoa", "wheat", "corn")
- `region`: The agricultural region (e.g., "west-africa", "us-corn-belt", "argentina")
- `timeframe`: Analysis timeframe (e.g., "current", "7-day", "30-day")

**Returns:**
- Weather impact assessment
- Price movement prediction
- Risk level
- Trading recommendations

### `getGrowingSeasonStatus`

Checks the current status of growing seasons for a specific commodity.

**Parameters:**
- `commodity`: The agricultural commodity
- `region`: The growing region

**Returns:**
- Current growing stage
- Weather conditions vs. optimal
- Yield forecast impact
- Critical dates ahead

### `monitorNaturalDisasters`

Monitors for natural disasters and extreme weather events affecting agricultural regions.

**Parameters:**
- `regions`: Array of regions to monitor (optional, defaults to all major agricultural regions)

**Returns:**
- Active alerts
- Severity levels
- Affected commodities
- Recommended actions

## Usage Example

```typescript
import { WeatherImpactAgent } from '@commodities-futures/weather-impact-agent';

const agent = new WeatherImpactAgent({
  apiKey: process.env.WEATHER_API_KEY,
});

// Analyze weather impact on cocoa in West Africa
const analysis = await agent.analyzeWeatherImpact({
  commodity: 'cocoa',
  region: 'west-africa',
  timeframe: '30-day',
});

console.log(`Risk Level: ${analysis.riskLevel}`);
console.log(`Price Impact: ${analysis.priceImpact}`);
console.log(`Recommendation: ${analysis.recommendation}`);
```

## Installation

```bash
bun install
```

## Development

```bash
# Build the agent
bun run build

# Run tests
bun run test

# Type checking
bun run type-check

# Development mode
bun run dev
```

## Configuration

Set the following environment variables:

- `WEATHER_API_KEY`: API key for weather data provider
- `LUCID_AGENT_PAYMENT_ADDRESS`: Solana address for receiving payments

## License

MIT
