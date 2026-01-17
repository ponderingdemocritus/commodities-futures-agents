/**
 * Types for Weather Impact Agent
 */

export type Commodity =
  | 'cocoa'
  | 'coffee'
  | 'wheat'
  | 'corn'
  | 'soybeans'
  | 'rice'
  | 'sugar'
  | 'cotton'
  | 'orange-juice'
  | 'cattle';

export type Region =
  | 'west-africa'
  | 'south-america'
  | 'us-corn-belt'
  | 'us-wheat-belt'
  | 'argentina'
  | 'brazil'
  | 'southeast-asia'
  | 'india'
  | 'australia'
  | 'europe';

export type Timeframe = 'current' | '7-day' | '14-day' | '30-day' | '90-day';

export type RiskLevel = 'low' | 'moderate' | 'high' | 'critical';

export type WeatherCondition =
  | 'drought'
  | 'excessive-rain'
  | 'flooding'
  | 'frost'
  | 'heatwave'
  | 'hurricane'
  | 'normal'
  | 'optimal';

export type GrowingStage =
  | 'planting'
  | 'germination'
  | 'vegetative'
  | 'flowering'
  | 'fruit-development'
  | 'maturation'
  | 'harvest'
  | 'dormant';

export interface WeatherData {
  date: string;
  temperature: {
    min: number;
    max: number;
    avg: number;
  };
  precipitation: number;
  humidity: number;
  windSpeed: number;
  conditions: WeatherCondition[];
}

export interface WeatherForecast {
  forecastDate: string;
  data: WeatherData[];
  confidence: number;
}

export interface HistoricalCorrelation {
  weatherPattern: string;
  priceMovement: number;
  occurrences: number;
  averageImpact: number;
  timelag: number; // days between weather event and price impact
}

export interface WeatherImpactAnalysis {
  commodity: Commodity;
  region: Region;
  timeframe: Timeframe;
  currentWeather: WeatherData;
  forecast: WeatherForecast;
  riskLevel: RiskLevel;
  priceImpact: {
    direction: 'bullish' | 'bearish' | 'neutral';
    magnitude: number; // percentage
    confidence: number; // 0-1
  };
  historicalCorrelations: HistoricalCorrelation[];
  recommendation: string;
  alerts: string[];
  timestamp: string;
}

export interface GrowingSeasonStatus {
  commodity: Commodity;
  region: Region;
  currentStage: GrowingStage;
  stageProgress: number; // 0-1
  weatherConditions: {
    current: WeatherCondition[];
    optimal: WeatherCondition[];
    deviation: number; // 0-1, how far from optimal
  };
  yieldForecast: {
    expected: number; // percentage of normal
    confidence: number;
    factors: string[];
  };
  criticalDates: {
    date: string;
    event: string;
    importance: 'low' | 'medium' | 'high' | 'critical';
  }[];
  timestamp: string;
}

export interface NaturalDisasterAlert {
  id: string;
  type: 'drought' | 'flood' | 'hurricane' | 'frost' | 'heatwave' | 'wildfire';
  severity: RiskLevel;
  affectedRegions: Region[];
  affectedCommodities: Commodity[];
  startDate: string;
  expectedDuration: number; // days
  priceImpact: {
    commodity: Commodity;
    estimatedImpact: number; // percentage
    confidence: number;
  }[];
  recommendedActions: string[];
  updates: {
    timestamp: string;
    message: string;
  }[];
}

export interface AgentConfig {
  weatherApiKey?: string;
  paymentAddress?: string;
  enableHistoricalAnalysis?: boolean;
  cacheEnabled?: boolean;
  cacheDuration?: number; // minutes
}

export interface AnalyzeWeatherImpactInput {
  commodity: Commodity;
  region: Region;
  timeframe: Timeframe;
}

export interface GetGrowingSeasonStatusInput {
  commodity: Commodity;
  region: Region;
}

export interface MonitorNaturalDisastersInput {
  regions?: Region[];
}
