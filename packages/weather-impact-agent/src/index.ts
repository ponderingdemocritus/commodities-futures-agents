/**
 * Weather Impact Agent - Main Entrypoint
 * Tracks weather patterns and forecasts to predict agricultural commodity price movements
 */

import { createAgent, defineEntrypoint } from '@lucid-agents/sdk';
import { WeatherService } from './weather-service';
import { PriceAnalyzer } from './price-analyzer';
import { SeasonMonitor } from './season-monitor';
import { DisasterMonitor } from './disaster-monitor';
import type {
  AgentConfig,
  AnalyzeWeatherImpactInput,
  GetGrowingSeasonStatusInput,
  MonitorNaturalDisastersInput,
  WeatherImpactAnalysis,
  GrowingSeasonStatus,
  NaturalDisasterAlert,
  Region,
} from './types';

/**
 * Entrypoint: Analyze weather impact on commodity prices
 */
const analyzeWeatherImpact = defineEntrypoint({
  name: 'analyzeWeatherImpact',
  description:
    'Analyzes current and forecasted weather conditions for a specific commodity and region to predict price movements',
  inputSchema: {
    type: 'object',
    properties: {
      commodity: {
        type: 'string',
        enum: [
          'cocoa',
          'coffee',
          'wheat',
          'corn',
          'soybeans',
          'rice',
          'sugar',
          'cotton',
          'orange-juice',
          'cattle',
        ],
        description: 'The agricultural commodity to analyze',
      },
      region: {
        type: 'string',
        enum: [
          'west-africa',
          'south-america',
          'us-corn-belt',
          'us-wheat-belt',
          'argentina',
          'brazil',
          'southeast-asia',
          'india',
          'australia',
          'europe',
        ],
        description: 'The agricultural region',
      },
      timeframe: {
        type: 'string',
        enum: ['current', '7-day', '14-day', '30-day', '90-day'],
        description: 'Analysis timeframe',
      },
    },
    required: ['commodity', 'region', 'timeframe'],
  },
  async handler(input: AnalyzeWeatherImpactInput, context) {
    const config = context.config as AgentConfig;
    const weatherService = new WeatherService(
      config.weatherApiKey,
      config.cacheDuration
    );
    const priceAnalyzer = new PriceAnalyzer();

    // Get current weather and forecast
    const currentWeather = await weatherService.getCurrentWeather(input.region);
    const forecast = await weatherService.getWeatherForecast(
      input.region,
      input.timeframe
    );

    // Get historical correlations
    const historicalCorrelations = await weatherService.getHistoricalCorrelations(
      input.commodity,
      input.region
    );

    // Analyze price impact
    const priceImpact = priceAnalyzer.analyzePriceImpact(
      input.commodity,
      currentWeather,
      forecast,
      historicalCorrelations
    );

    // Calculate risk level
    const riskLevel = priceAnalyzer.calculateRiskLevel(currentWeather, forecast);

    // Generate recommendation
    const recommendation = priceAnalyzer.generateRecommendation(
      priceImpact,
      riskLevel
    );

    // Generate alerts
    const alerts = priceAnalyzer.generateAlerts(
      currentWeather,
      forecast,
      input.commodity,
      input.region
    );

    const analysis: WeatherImpactAnalysis = {
      commodity: input.commodity,
      region: input.region,
      timeframe: input.timeframe,
      currentWeather,
      forecast,
      riskLevel,
      priceImpact,
      historicalCorrelations,
      recommendation,
      alerts,
      timestamp: new Date().toISOString(),
    };

    return analysis;
  },
});

/**
 * Entrypoint: Get growing season status
 */
const getGrowingSeasonStatus = defineEntrypoint({
  name: 'getGrowingSeasonStatus',
  description:
    'Checks the current status of growing seasons for a specific commodity and assesses weather impact on yields',
  inputSchema: {
    type: 'object',
    properties: {
      commodity: {
        type: 'string',
        enum: [
          'cocoa',
          'coffee',
          'wheat',
          'corn',
          'soybeans',
          'rice',
          'sugar',
          'cotton',
          'orange-juice',
          'cattle',
        ],
        description: 'The agricultural commodity',
      },
      region: {
        type: 'string',
        enum: [
          'west-africa',
          'south-america',
          'us-corn-belt',
          'us-wheat-belt',
          'argentina',
          'brazil',
          'southeast-asia',
          'india',
          'australia',
          'europe',
        ],
        description: 'The growing region',
      },
    },
    required: ['commodity', 'region'],
  },
  async handler(input: GetGrowingSeasonStatusInput, context) {
    const config = context.config as AgentConfig;
    const weatherService = new WeatherService(
      config.weatherApiKey,
      config.cacheDuration
    );
    const seasonMonitor = new SeasonMonitor();

    // Get current weather
    const currentWeather = await weatherService.getCurrentWeather(input.region);

    // Detect weather conditions
    const conditions = weatherService.detectConditions(currentWeather);

    // Get optimal conditions for current stage
    // We need to get the season status first to know the stage
    const tempStatus = seasonMonitor.getSeasonStatus(
      input.commodity,
      input.region,
      conditions,
      0
    );

    // Calculate deviation from optimal
    const deviation = weatherService.calculateDeviation(
      conditions,
      tempStatus.weatherConditions.optimal
    );

    // Get full season status
    const status = seasonMonitor.getSeasonStatus(
      input.commodity,
      input.region,
      conditions,
      deviation
    );

    const seasonStatus: GrowingSeasonStatus = {
      ...status,
      timestamp: new Date().toISOString(),
    };

    return seasonStatus;
  },
});

/**
 * Entrypoint: Monitor natural disasters
 */
const monitorNaturalDisasters = defineEntrypoint({
  name: 'monitorNaturalDisasters',
  description:
    'Monitors for natural disasters and extreme weather events affecting agricultural regions',
  inputSchema: {
    type: 'object',
    properties: {
      regions: {
        type: 'array',
        items: {
          type: 'string',
          enum: [
            'west-africa',
            'south-america',
            'us-corn-belt',
            'us-wheat-belt',
            'argentina',
            'brazil',
            'southeast-asia',
            'india',
            'australia',
            'europe',
          ],
        },
        description:
          'Array of regions to monitor (optional, defaults to all major agricultural regions)',
      },
    },
  },
  async handler(input: MonitorNaturalDisastersInput, context) {
    const config = context.config as AgentConfig;
    const weatherService = new WeatherService(
      config.weatherApiKey,
      config.cacheDuration
    );
    const disasterMonitor = new DisasterMonitor();

    // Default to all major agricultural regions if not specified
    const regionsToMonitor: Region[] = input.regions || [
      'west-africa',
      'south-america',
      'us-corn-belt',
      'us-wheat-belt',
      'argentina',
      'brazil',
      'southeast-asia',
      'india',
      'australia',
      'europe',
    ];

    // Collect weather data for all regions
    const weatherData = new Map();
    const forecasts = new Map();

    for (const region of regionsToMonitor) {
      const current = await weatherService.getCurrentWeather(region);
      const forecast = await weatherService.getWeatherForecast(region, '7-day');

      weatherData.set(region, current);
      forecasts.set(region, forecast);
    }

    // Monitor for disasters
    const alerts = disasterMonitor.monitorRegions(
      regionsToMonitor,
      weatherData,
      forecasts
    );

    return {
      alerts,
      monitoredRegions: regionsToMonitor,
      timestamp: new Date().toISOString(),
    };
  },
});

/**
 * Create and export the Weather Impact Agent
 */
export const agent = createAgent({
  name: 'weather-impact-agent',
  version: '1.0.0',
  description:
    'Tracks weather patterns and forecasts to predict agricultural commodity price movements and generate trading alerts',
  entrypoints: [
    analyzeWeatherImpact,
    getGrowingSeasonStatus,
    monitorNaturalDisasters,
  ],
  config: {
    weatherApiKey: process.env.WEATHER_API_KEY,
    paymentAddress: process.env.LUCID_AGENT_PAYMENT_ADDRESS,
    enableHistoricalAnalysis: true,
    cacheEnabled: true,
    cacheDuration: 30, // 30 minutes
  } as AgentConfig,
});

// Export types for consumers
export * from './types';

// Export services for testing
export { WeatherService, PriceAnalyzer, SeasonMonitor, DisasterMonitor };
