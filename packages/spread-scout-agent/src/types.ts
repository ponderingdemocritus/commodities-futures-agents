/**
 * Types for Spread Scout Agent
 */

export interface CommodityPrice {
  exchange: string;
  symbol: string;
  price: number;
  volume: number;
  timestamp: number;
  contractMonth?: string; // e.g., "2024-03" for March 2024
}

export interface SpreadOpportunity {
  type: 'calendar' | 'inter-commodity' | 'inter-exchange';
  spread: number;
  profitPotential: number;
  marginRequirement: number;
  marginPercentage: number;
  description: string;
  legs: SpreadLeg[];
  confidence: number;
  timestamp: number;
}

export interface SpreadLeg {
  action: 'buy' | 'sell';
  exchange: string;
  symbol: string;
  price: number;
  contractMonth?: string;
  quantity: number;
}

export interface ArbitrageOpportunity {
  commodity: string;
  buyExchange: string;
  sellExchange: string;
  buyPrice: number;
  sellPrice: number;
  priceDifference: number;
  profitPercentage: number;
  estimatedProfit: number;
  marginRequired: number;
  executionSignal: 'strong_buy' | 'buy' | 'neutral' | 'sell' | 'strong_sell';
  timestamp: number;
}

export interface CalendarSpread {
  commodity: string;
  exchange: string;
  nearMonth: string;
  farMonth: string;
  nearPrice: number;
  farPrice: number;
  spread: number;
  spreadType: 'contango' | 'backwardation';
  profitPotential: number;
  marginRequirement: number;
  recommendedAction: 'long_spread' | 'short_spread' | 'hold';
  timestamp: number;
}

export interface InterCommoditySpread {
  commodity1: string;
  commodity2: string;
  exchange: string;
  price1: number;
  price2: number;
  ratio: number;
  historicalRatio: number;
  deviation: number;
  profitPotential: number;
  marginRequirement: number;
  signal: 'strong_buy' | 'buy' | 'neutral' | 'sell' | 'strong_sell';
  timestamp: number;
}

export interface MarketData {
  prices: CommodityPrice[];
  lastUpdate: number;
}

export interface SpreadScoutInput {
  commodities?: string[];
  exchanges?: string[];
  minProfitThreshold?: number;
  maxMarginPercentage?: number;
  includeCalendarSpreads?: boolean;
  includeInterCommoditySpreads?: boolean;
  includeArbitrage?: boolean;
}

export interface SpreadScoutOutput {
  opportunities: SpreadOpportunity[];
  arbitrageOpportunities: ArbitrageOpportunity[];
  calendarSpreads: CalendarSpread[];
  interCommoditySpreads: InterCommoditySpread[];
  summary: {
    totalOpportunities: number;
    highestProfit: number;
    lowestMargin: number;
    recommendedTrades: number;
  };
  timestamp: number;
}
