/**
 * News source types for aggregation
 */
export enum NewsSource {
  REUTERS = 'reuters',
  BLOOMBERG = 'bloomberg',
  WSJ = 'wsj',
  FINANCIAL_TIMES = 'financial_times',
  COMMODITY_NEWS = 'commodity_news',
  TRADE_PUBLICATIONS = 'trade_publications',
}

/**
 * Event categories for classification
 */
export enum EventCategory {
  GEOPOLITICAL = 'geopolitical',
  SUPPLY_CHAIN = 'supply_chain',
  WEATHER = 'weather',
  REGULATORY = 'regulatory',
  ECONOMIC = 'economic',
  MARKET = 'market',
  TRADE_POLICY = 'trade_policy',
  ENVIRONMENTAL = 'environmental',
}

/**
 * Sentiment classification
 */
export enum Sentiment {
  VERY_POSITIVE = 'very_positive',
  POSITIVE = 'positive',
  NEUTRAL = 'neutral',
  NEGATIVE = 'negative',
  VERY_NEGATIVE = 'very_negative',
}

/**
 * Commodity types affected by events
 */
export enum CommodityType {
  ENERGY = 'energy', // Oil, Natural Gas
  METALS = 'metals', // Gold, Silver, Copper
  AGRICULTURE = 'agriculture', // Wheat, Corn, Soybeans
  LIVESTOCK = 'livestock', // Cattle, Hogs
  SOFT_COMMODITIES = 'soft_commodities', // Coffee, Sugar, Cotton
}

/**
 * Alert severity levels
 */
export enum AlertSeverity {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
  INFO = 'info',
}

/**
 * Raw news article structure
 */
export interface NewsArticle {
  id: string;
  source: NewsSource;
  title: string;
  content: string;
  url: string;
  publishedAt: Date;
  author?: string;
  tags: string[];
}

/**
 * Geopolitical event data
 */
export interface GeopoliticalEvent {
  id: string;
  title: string;
  description: string;
  location: string;
  countries: string[];
  eventDate: Date;
  detectedAt: Date;
  category: EventCategory;
  severity: number; // 0-10 scale
  sources: string[];
}

/**
 * Supply chain disruption data
 */
export interface SupplyChainDisruption {
  id: string;
  title: string;
  description: string;
  affectedRegions: string[];
  affectedCommodities: CommodityType[];
  disruptionType: 'shortage' | 'delay' | 'blockage' | 'shortage_risk' | 'price_spike';
  startDate: Date;
  estimatedDuration?: string;
  severity: number; // 0-10 scale
  sources: string[];
}

/**
 * Sentiment analysis result
 */
export interface SentimentAnalysis {
  sentiment: Sentiment;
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

/**
 * Impact score for a commodity
 */
export interface ImpactScore {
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

/**
 * Alert for major events
 */
export interface Alert {
  id: string;
  title: string;
  message: string;
  severity: AlertSeverity;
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

/**
 * News aggregation query parameters
 */
export interface NewsQuery {
  keywords?: string[];
  sources?: NewsSource[];
  categories?: EventCategory[];
  commodities?: CommodityType[];
  startDate?: Date;
  endDate?: Date;
  limit?: number;
}

/**
 * News aggregation response
 */
export interface NewsAggregationResult {
  articles: NewsArticle[];
  geopoliticalEvents: GeopoliticalEvent[];
  supplyChainDisruptions: SupplyChainDisruption[];
  sentimentAnalysis: SentimentAnalysis;
  impactScores: ImpactScore[];
  alerts: Alert[];
  metadata: {
    totalArticles: number;
    dateRange: {
      start: Date;
      end: Date;
    };
    sources: NewsSource[];
    processingTime: number;
  };
}

/**
 * Agent configuration
 */
export interface NewsPulseConfig {
  apiKeys?: {
    newsApi?: string;
    openai?: string;
    [key: string]: string | undefined;
  };
  sources?: NewsSource[];
  updateInterval?: number; // milliseconds
  alertThresholds?: {
    impactScore?: number;
    sentimentScore?: number;
    severity?: number;
  };
  commodityFocus?: CommodityType[];
}

/**
 * Agent entrypoint request types
 */
export interface AnalyzeNewsRequest {
  query: NewsQuery;
  config?: Partial<NewsPulseConfig>;
}

export interface GetAlertsRequest {
  severity?: AlertSeverity[];
  commodities?: CommodityType[];
  categories?: EventCategory[];
  limit?: number;
}

export interface GetImpactScoresRequest {
  commodities?: CommodityType[];
  timeframe?: ImpactScore['timeframe'][];
}

/**
 * Agent entrypoint response types
 */
export interface AnalyzeNewsResponse {
  success: boolean;
  data?: NewsAggregationResult;
  error?: string;
}

export interface GetAlertsResponse {
  success: boolean;
  data?: Alert[];
  error?: string;
}

export interface GetImpactScoresResponse {
  success: boolean;
  data?: ImpactScore[];
  error?: string;
}
