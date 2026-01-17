/**
 * Weather Service for fetching and analyzing weather data
 */

import type {
  Commodity,
  Region,
  Timeframe,
  WeatherData,
  WeatherForecast,
  WeatherCondition,
  HistoricalCorrelation,
} from './types';

export class WeatherService {
  private apiKey: string | undefined;
  private cache: Map<string, { data: any; expiry: number }>;
  private cacheDuration: number;

  constructor(apiKey?: string, cacheDuration: number = 30) {
    this.apiKey = apiKey;
    this.cache = new Map();
    this.cacheDuration = cacheDuration * 60 * 1000; // convert to milliseconds
  }

  /**
   * Get current weather data for a region
   */
  async getCurrentWeather(region: Region): Promise<WeatherData> {
    const cacheKey = `current-${region}`;
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    // In production, this would call a real weather API
    // For now, we'll simulate with realistic data
    const weatherData = this.simulateCurrentWeather(region);
    this.setCache(cacheKey, weatherData);
    return weatherData;
  }

  /**
   * Get weather forecast for a region
   */
  async getWeatherForecast(
    region: Region,
    timeframe: Timeframe
  ): Promise<WeatherForecast> {
    const cacheKey = `forecast-${region}-${timeframe}`;
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    const days = this.timeframeToDays(timeframe);
    const forecast = this.simulateForecast(region, days);
    this.setCache(cacheKey, forecast);
    return forecast;
  }

  /**
   * Get historical weather-price correlations
   */
  async getHistoricalCorrelations(
    commodity: Commodity,
    region: Region
  ): Promise<HistoricalCorrelation[]> {
    const cacheKey = `correlations-${commodity}-${region}`;
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    const correlations = this.simulateHistoricalCorrelations(commodity, region);
    this.setCache(cacheKey, correlations);
    return correlations;
  }

  /**
   * Detect weather conditions from weather data
   */
  detectConditions(weatherData: WeatherData): WeatherCondition[] {
    const conditions: WeatherCondition[] = [];

    // Drought detection (low precipitation, high temps)
    if (weatherData.precipitation < 5 && weatherData.temperature.avg > 30) {
      conditions.push('drought');
    }

    // Excessive rain detection
    if (weatherData.precipitation > 50) {
      conditions.push('excessive-rain');
    }

    // Flooding detection (very high precipitation)
    if (weatherData.precipitation > 100) {
      conditions.push('flooding');
    }

    // Frost detection (low temps)
    if (weatherData.temperature.min < 2) {
      conditions.push('frost');
    }

    // Heatwave detection (sustained high temps)
    if (weatherData.temperature.avg > 35) {
      conditions.push('heatwave');
    }

    // Hurricane detection (high wind speeds + heavy rain)
    if (weatherData.windSpeed > 120 && weatherData.precipitation > 80) {
      conditions.push('hurricane');
    }

    // Optimal conditions
    if (
      weatherData.precipitation >= 20 &&
      weatherData.precipitation <= 40 &&
      weatherData.temperature.avg >= 20 &&
      weatherData.temperature.avg <= 28 &&
      weatherData.windSpeed < 30
    ) {
      conditions.push('optimal');
    }

    // Normal conditions (no extremes)
    if (conditions.length === 0) {
      conditions.push('normal');
    }

    return conditions;
  }

  /**
   * Calculate deviation from optimal conditions
   */
  calculateDeviation(
    current: WeatherCondition[],
    optimal: WeatherCondition[]
  ): number {
    // If current includes any adverse conditions, deviation is high
    const adverseConditions: WeatherCondition[] = [
      'drought',
      'excessive-rain',
      'flooding',
      'frost',
      'heatwave',
      'hurricane',
    ];

    const hasAdverse = current.some((c) => adverseConditions.includes(c));
    if (hasAdverse) return 0.7;

    // If current has optimal, deviation is low
    if (current.includes('optimal')) return 0.1;

    // Normal conditions have moderate deviation
    return 0.3;
  }

  // Private helper methods

  private getFromCache(key: string): any | null {
    const cached = this.cache.get(key);
    if (!cached) return null;

    if (Date.now() > cached.expiry) {
      this.cache.delete(key);
      return null;
    }

    return cached.data;
  }

  private setCache(key: string, data: any): void {
    this.cache.set(key, {
      data,
      expiry: Date.now() + this.cacheDuration,
    });
  }

  private timeframeToDays(timeframe: Timeframe): number {
    switch (timeframe) {
      case 'current':
        return 1;
      case '7-day':
        return 7;
      case '14-day':
        return 14;
      case '30-day':
        return 30;
      case '90-day':
        return 90;
      default:
        return 7;
    }
  }

  private simulateCurrentWeather(region: Region): WeatherData {
    // Simulate weather based on region characteristics
    const baseTemp = this.getRegionBaseTemp(region);
    const basePrecip = this.getRegionBasePrecip(region);

    const weatherData: WeatherData = {
      date: new Date().toISOString().split('T')[0],
      temperature: {
        min: baseTemp - 5 + Math.random() * 3,
        max: baseTemp + 5 + Math.random() * 3,
        avg: baseTemp + Math.random() * 2 - 1,
      },
      precipitation: basePrecip + Math.random() * 20 - 10,
      humidity: 60 + Math.random() * 30,
      windSpeed: 10 + Math.random() * 20,
      conditions: [],
    };

    weatherData.conditions = this.detectConditions(weatherData);
    return weatherData;
  }

  private simulateForecast(region: Region, days: number): WeatherForecast {
    const forecastData: WeatherData[] = [];
    const startDate = new Date();

    for (let i = 0; i < days; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);

      const weather = this.simulateCurrentWeather(region);
      weather.date = date.toISOString().split('T')[0];
      forecastData.push(weather);
    }

    return {
      forecastDate: new Date().toISOString().split('T')[0],
      data: forecastData,
      confidence: 0.75 - (days / 100), // confidence decreases with time
    };
  }

  private simulateHistoricalCorrelations(
    commodity: Commodity,
    region: Region
  ): HistoricalCorrelation[] {
    // Simulate historical correlations based on commodity and region
    const correlations: HistoricalCorrelation[] = [];

    if (commodity === 'cocoa' && region === 'west-africa') {
      correlations.push({
        weatherPattern: 'drought',
        priceMovement: 15.5,
        occurrences: 8,
        averageImpact: 12.3,
        timelag: 14,
      });
      correlations.push({
        weatherPattern: 'excessive-rain',
        priceMovement: -8.2,
        occurrences: 12,
        averageImpact: -6.5,
        timelag: 7,
      });
    }

    if (commodity === 'wheat' && region === 'us-wheat-belt') {
      correlations.push({
        weatherPattern: 'drought',
        priceMovement: 18.7,
        occurrences: 15,
        averageImpact: 14.2,
        timelag: 21,
      });
      correlations.push({
        weatherPattern: 'frost',
        priceMovement: 12.3,
        occurrences: 6,
        averageImpact: 10.1,
        timelag: 3,
      });
    }

    // Add more correlations for other commodities
    correlations.push({
      weatherPattern: 'optimal',
      priceMovement: -2.5,
      occurrences: 45,
      averageImpact: -3.1,
      timelag: 30,
    });

    return correlations;
  }

  private getRegionBaseTemp(region: Region): number {
    const temps: Record<Region, number> = {
      'west-africa': 28,
      'south-america': 26,
      'us-corn-belt': 20,
      'us-wheat-belt': 18,
      argentina: 22,
      brazil: 27,
      'southeast-asia': 29,
      india: 30,
      australia: 24,
      europe: 15,
    };
    return temps[region] || 20;
  }

  private getRegionBasePrecip(region: Region): number {
    const precip: Record<Region, number> = {
      'west-africa': 40,
      'south-america': 50,
      'us-corn-belt': 30,
      'us-wheat-belt': 25,
      argentina: 35,
      brazil: 55,
      'southeast-asia': 60,
      india: 45,
      australia: 20,
      europe: 35,
    };
    return precip[region] || 30;
  }
}
