# News Pulse Agent

A production-ready Lucid Agent that aggregates commodity market news, geopolitical events, and supply chain disruptions with advanced sentiment analysis and impact scoring.

## Overview

The News Pulse Agent addresses critical challenges in commodity futures trading by providing real-time market intelligence, tracking geopolitical risks, monitoring supply chain disruptions, and delivering actionable insights through sentiment analysis and impact scoring.

### Key Features

- **Multi-Source News Aggregation**: Collect and consolidate news from major financial sources (Reuters, Bloomberg, WSJ, Financial Times, etc.)
- **Geopolitical Event Monitoring**: Detect and track geopolitical events that impact commodity markets
- **Supply Chain Disruption Tracking**: Monitor shipping routes, port congestion, and supply chain bottlenecks
- **Sentiment Analysis**: Advanced NLP-based sentiment analysis with aspect-level insights
- **Impact Scoring**: Calculate bullish/bearish impact scores for all commodity types
- **Real-Time Alerts**: Configurable alerts for high-severity events and significant market moves

### Supported Commodity Types

- **Energy**: Oil, Natural Gas, Petroleum
- **Metals**: Gold, Silver, Copper, Aluminum
- **Agriculture**: Wheat, Corn, Soybeans, Grains
- **Livestock**: Cattle, Hogs, Beef
- **Soft Commodities**: Coffee, Sugar, Cotton, Cocoa

## Installation

```bash
# Install dependencies
bun install

# Build the agent
bun run build

# Run tests
bun run test

# Type check
bun run type-check
```

## Quick Start

### Basic Usage

```typescript
import { NewsPulseAgent } from '@commodities-futures-agents/news-pulse-agent';

// Initialize the agent
const agent = new NewsPulseAgent({
  sources: [NewsSource.REUTERS, NewsSource.BLOOMBERG],
  alertThresholds: {
    impactScore: 6,
    sentimentScore: 0.6,
    severity: 7,
  },
});

// Analyze recent news
const result = await agent.analyzeNews({
  query: {
    keywords: ['oil', 'opec'],
    limit: 20,
  },
});

if (result.success && result.data) {
  console.log(`Found ${result.data.articles.length} articles`);
  console.log(`Detected ${result.data.geopoliticalEvents.length} geopolitical events`);
  console.log(`Overall sentiment: ${result.data.sentimentAnalysis.sentiment}`);

  // Print impact scores
  result.data.impactScores.forEach(score => {
    console.log(`${score.commodity}: ${score.impactScore.toFixed(1)} (${score.timeframe})`);
  });

  // Print alerts
  result.data.alerts.forEach(alert => {
    console.log(`[${alert.severity}] ${alert.title}`);
  });
}
```

### Using Lucid SDK Entrypoints

```typescript
import { newsPulseAgent } from '@commodities-futures-agents/news-pulse-agent';

// Initialize the agent
await newsPulseAgent.invoke('initialize', {
  alertThresholds: {
    impactScore: 7,
  },
});

// Analyze news
const analysis = await newsPulseAgent.invoke('analyzeNews', {
  query: {
    keywords: ['gold', 'silver'],
    startDate: new Date('2024-01-01'),
    limit: 50,
  },
});

// Get active alerts
const alerts = await newsPulseAgent.invoke('getAlerts', {
  severity: ['high', 'critical'],
  commodities: ['energy', 'metals'],
});

// Get impact scores
const scores = await newsPulseAgent.invoke('getImpactScores', {
  commodities: ['energy'],
  timeframe: ['immediate', 'short_term'],
});
```

## API Reference

### Agent Configuration

```typescript
interface NewsPulseConfig {
  apiKeys?: {
    newsApi?: string;
    openai?: string;
  };
  sources?: NewsSource[];
  updateInterval?: number;
  alertThresholds?: {
    impactScore?: number;
    sentimentScore?: number;
    severity?: number;
  };
  commodityFocus?: CommodityType[];
}
```

### Entrypoints

#### `initialize`

Initialize the agent with custom configuration.

**Input:**
```typescript
{
  sources?: NewsSource[];
  alertThresholds?: {
    impactScore?: number;
    sentimentScore?: number;
    severity?: number;
  };
}
```

**Output:**
```typescript
{
  success: boolean;
  message: string;
}
```

#### `analyzeNews`

Analyze commodity market news and generate comprehensive insights.

**Input:**
```typescript
{
  query: {
    keywords?: string[];
    sources?: NewsSource[];
    categories?: EventCategory[];
    commodities?: CommodityType[];
    startDate?: Date;
    endDate?: Date;
    limit?: number;
  };
  config?: Partial<NewsPulseConfig>;
}
```

**Output:**
```typescript
{
  success: boolean;
  data?: {
    articles: NewsArticle[];
    geopoliticalEvents: GeopoliticalEvent[];
    supplyChainDisruptions: SupplyChainDisruption[];
    sentimentAnalysis: SentimentAnalysis;
    impactScores: ImpactScore[];
    alerts: Alert[];
    metadata: {
      totalArticles: number;
      dateRange: { start: Date; end: Date };
      sources: NewsSource[];
      processingTime: number;
    };
  };
  error?: string;
}
```

#### `getAlerts`

Retrieve active alerts based on filters.

**Input:**
```typescript
{
  severity?: AlertSeverity[];
  commodities?: CommodityType[];
  categories?: EventCategory[];
  limit?: number;
}
```

**Output:**
```typescript
{
  success: boolean;
  data?: Alert[];
  error?: string;
}
```

#### `getImpactScores`

Get impact scores for commodity prices.

**Input:**
```typescript
{
  commodities?: CommodityType[];
  timeframe?: ('immediate' | 'short_term' | 'medium_term' | 'long_term')[];
}
```

**Output:**
```typescript
{
  success: boolean;
  data?: ImpactScore[];
  error?: string;
}
```

#### `healthCheck`

Check agent health status.

**Output:**
```typescript
{
  status: string;
  timestamp: string;
}
```

## Data Types

### NewsArticle

```typescript
interface NewsArticle {
  id: string;
  source: NewsSource;
  title: string;
  content: string;
  url: string;
  publishedAt: Date;
  author?: string;
  tags: string[];
}
```

### GeopoliticalEvent

```typescript
interface GeopoliticalEvent {
  id: string;
  title: string;
  description: string;
  location: string;
  countries: string[];
  eventDate: Date;
  detectedAt: Date;
  category: EventCategory;
  severity: number; // 0-10
  sources: string[];
}
```

### SupplyChainDisruption

```typescript
interface SupplyChainDisruption {
  id: string;
  title: string;
  description: string;
  affectedRegions: string[];
  affectedCommodities: CommodityType[];
  disruptionType: 'shortage' | 'delay' | 'blockage' | 'shortage_risk' | 'price_spike';
  startDate: Date;
  estimatedDuration?: string;
  severity: number; // 0-10
  sources: string[];
}
```

### SentimentAnalysis

```typescript
interface SentimentAnalysis {
  sentiment: 'very_positive' | 'positive' | 'neutral' | 'negative' | 'very_negative';
  score: number; // -1 to 1
  confidence: number; // 0 to 1
  keywords: string[];
  entities: string[];
  aspects: {
    [key: string]: {
      sentiment: Sentiment;
      score: number;
    };
  };
}
```

### ImpactScore

```typescript
interface ImpactScore {
  commodity: CommodityType;
  impactScore: number; // -10 to 10 (negative = bearish, positive = bullish)
  confidence: number; // 0 to 1
  timeframe: 'immediate' | 'short_term' | 'medium_term' | 'long_term';
  factors: Array<{
    type: 'geopolitical' | 'supply_chain' | 'demand' | 'sentiment' | 'weather';
    weight: number;
    contribution: number;
  }>;
}
```

### Alert

```typescript
interface Alert {
  id: string;
  title: string;
  message: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  category: EventCategory;
  affectedCommodities: CommodityType[];
  impactScores: ImpactScore[];
  timestamp: Date;
  expiresAt?: Date;
  metadata: {
    eventId?: string;
    sources: string[];
    relatedArticles: string[];
  };
}
```

## Use Cases

### 1. Commodity Price Risk Monitoring

```typescript
const agent = new NewsPulseAgent({
  commodityFocus: [CommodityType.ENERGY],
  alertThresholds: { impactScore: 7 },
});

const result = await agent.analyzeNews({
  query: {
    keywords: ['oil', 'crude', 'opec'],
    limit: 30,
  },
});

// Get critical alerts for energy sector
const energyAlerts = result.data?.alerts.filter(
  alert => alert.affectedCommodities.includes(CommodityType.ENERGY)
);
```

### 2. Geopolitical Risk Assessment

```typescript
const result = await agent.analyzeNews({
  query: {
    categories: [EventCategory.GEOPOLITICAL],
    limit: 50,
  },
});

// Analyze geopolitical events by severity
const highRiskEvents = result.data?.geopoliticalEvents.filter(
  event => event.severity >= 8
);

console.log(`${highRiskEvents.length} high-risk geopolitical events detected`);
```

### 3. Supply Chain Monitoring

```typescript
const result = await agent.analyzeNews({
  query: {
    keywords: ['supply', 'shipping', 'port', 'disruption'],
    limit: 40,
  },
});

// Track critical supply chain disruptions
const criticalDisruptions = result.data?.supplyChainDisruptions.filter(
  d => d.severity >= 8
);

criticalDisruptions?.forEach(disruption => {
  console.log(`${disruption.title}`);
  console.log(`Affected commodities: ${disruption.affectedCommodities.join(', ')}`);
  console.log(`Regions: ${disruption.affectedRegions.join(', ')}`);
});
```

### 4. Sentiment-Based Trading Signals

```typescript
const result = await agent.analyzeNews({
  query: {
    commodities: [CommodityType.METALS],
    limit: 20,
  },
});

const sentiment = result.data?.sentimentAnalysis;

if (sentiment && sentiment.score > 0.5 && sentiment.confidence > 0.7) {
  console.log('Strong bullish sentiment detected for metals');
  console.log(`Sentiment score: ${sentiment.score.toFixed(2)}`);
  console.log(`Confidence: ${(sentiment.confidence * 100).toFixed(0)}%`);
}
```

## Testing

The agent includes a comprehensive test suite covering all modules:

```bash
# Run all tests
bun test

# Run specific test file
bun test src/agent.test.ts

# Run tests with coverage
bun test --coverage
```

### Test Coverage

- **News Aggregator**: Source filtering, keyword matching, date range filtering
- **Geopolitical Monitor**: Event detection, severity calculation, deduplication
- **Supply Chain Tracker**: Disruption detection, region extraction, severity scoring
- **Sentiment Analyzer**: Positive/negative/neutral classification, negation handling, aspect analysis
- **Impact Scorer**: Multi-factor scoring, commodity-specific impacts, confidence calculation
- **Alert System**: Alert generation, filtering, severity classification
- **Agent Integration**: End-to-end workflows, Lucid SDK entrypoints

## Architecture

```
src/
├── index.ts                    # Lucid SDK integration & entrypoints
├── agent.ts                    # Main agent orchestration
├── types.ts                    # TypeScript type definitions
├── modules/
│   ├── newsAggregator.ts       # Multi-source news aggregation
│   ├── geopoliticalMonitor.ts  # Geopolitical event detection
│   ├── supplyChainTracker.ts   # Supply chain disruption tracking
│   ├── sentimentAnalyzer.ts    # Sentiment analysis engine
│   ├── impactScorer.ts         # Impact score calculation
│   └── alertSystem.ts          # Real-time alert generation
└── tests/
    └── *.test.ts               # Comprehensive test suites
```

## Performance

- **Processing Time**: ~100-500ms for 20 articles (depending on analysis depth)
- **Memory Usage**: ~50-100MB for typical workloads
- **Scalability**: Handles 100+ articles with sub-second response times

## Limitations & Future Enhancements

### Current Limitations

- Mock news data in default mode (production requires API integrations)
- Sentiment analysis is rule-based (can be enhanced with ML models)
- Impact scoring uses heuristic weights (can be tuned with historical data)

### Planned Enhancements

- Integration with real news APIs (NewsAPI, Alpha Vantage, etc.)
- Machine learning-based sentiment analysis
- Historical price correlation for impact scoring
- WebSocket support for real-time streaming
- Customizable alert delivery (email, SMS, webhooks)
- Multi-language support

## License

MIT

## Support

For issues, feature requests, or questions, please file an issue in the repository.

## Contributing

Contributions are welcome! Please ensure all tests pass before submitting a pull request.

```bash
bun run type-check
bun test
bun run build
```
