/**
 * Tests for PriceAnalyzer
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { PriceAnalyzer } from './price-analyzer';
import type {
  WeatherData,
  WeatherForecast,
  HistoricalCorrelation,
  RiskLevel,
} from './types';

describe('PriceAnalyzer', () => {
  let priceAnalyzer: PriceAnalyzer;

  beforeEach(() => {
    priceAnalyzer = new PriceAnalyzer();
  });

  const createWeatherData = (conditions: string[]): WeatherData => ({
    date: '2024-01-01',
    temperature: { min: 20, max: 30, avg: 25 },
    precipitation: 30,
    humidity: 70,
    windSpeed: 15,
    conditions: conditions as any,
  });

  const createForecast = (
    conditions: string[][],
    confidence: number = 0.8
  ): WeatherForecast => ({
    forecastDate: '2024-01-01',
    data: conditions.map((cond, i) => ({
      ...createWeatherData(cond),
      date: `2024-01-${String(i + 1).padStart(2, '0')}`,
    })),
    confidence,
  });

  const createCorrelations = (): HistoricalCorrelation[] => [
    {
      weatherPattern: 'drought',
      priceMovement: 15,
      occurrences: 10,
      averageImpact: 12,
      timelag: 14,
    },
    {
      weatherPattern: 'optimal',
      priceMovement: -3,
      occurrences: 50,
      averageImpact: -2,
      timelag: 30,
    },
    {
      weatherPattern: 'flooding',
      priceMovement: 10,
      occurrences: 8,
      averageImpact: 9,
      timelag: 7,
    },
  ];

  describe('analyzePriceImpact', () => {
    test('should identify bullish direction for adverse conditions', () => {
      const currentWeather = createWeatherData(['drought']);
      const forecast = createForecast([['drought'], ['drought'], ['normal']]);
      const correlations = createCorrelations();

      const impact = priceAnalyzer.analyzePriceImpact(
        'cocoa',
        currentWeather,
        forecast,
        correlations
      );

      expect(impact.direction).toBe('bullish');
      expect(impact.magnitude).toBeGreaterThan(0);
      expect(impact.confidence).toBeGreaterThan(0);
      expect(impact.confidence).toBeLessThanOrEqual(1);
    });

    test('should identify bearish direction for optimal conditions', () => {
      const currentWeather = createWeatherData(['optimal']);
      const forecast = createForecast([['optimal'], ['optimal'], ['optimal']]);
      const correlations = createCorrelations();

      const impact = priceAnalyzer.analyzePriceImpact(
        'wheat',
        currentWeather,
        forecast,
        correlations
      );

      expect(impact.direction).toBe('bearish');
      expect(impact.magnitude).toBeGreaterThan(0);
    });

    test('should identify neutral direction for normal conditions', () => {
      const currentWeather = createWeatherData(['normal']);
      const forecast = createForecast([['normal'], ['normal'], ['normal']]);
      const correlations = createCorrelations();

      const impact = priceAnalyzer.analyzePriceImpact(
        'corn',
        currentWeather,
        forecast,
        correlations
      );

      expect(impact.direction).toBe('neutral');
    });

    test('should weight forecast more than current conditions', () => {
      const currentGood = createWeatherData(['optimal']);
      const currentBad = createWeatherData(['drought']);
      const badForecast = createForecast([
        ['drought'],
        ['drought'],
        ['drought'],
      ]);
      const correlations = createCorrelations();

      const impact1 = priceAnalyzer.analyzePriceImpact(
        'cocoa',
        currentGood,
        badForecast,
        correlations
      );
      const impact2 = priceAnalyzer.analyzePriceImpact(
        'cocoa',
        currentBad,
        badForecast,
        correlations
      );

      // Both should be bullish, but with similar magnitudes since forecast is weighted higher
      expect(impact1.direction).toBe('bullish');
      expect(impact2.direction).toBe('bullish');
    });

    test('should reduce confidence for lower forecast confidence', () => {
      const currentWeather = createWeatherData(['drought']);
      const highConfForecast = createForecast([['drought']], 0.9);
      const lowConfForecast = createForecast([['drought']], 0.5);
      const correlations = createCorrelations();

      const highConfImpact = priceAnalyzer.analyzePriceImpact(
        'cocoa',
        currentWeather,
        highConfForecast,
        correlations
      );
      const lowConfImpact = priceAnalyzer.analyzePriceImpact(
        'cocoa',
        currentWeather,
        lowConfForecast,
        correlations
      );

      expect(highConfImpact.confidence).toBeGreaterThan(lowConfImpact.confidence);
    });
  });

  describe('calculateRiskLevel', () => {
    test('should return critical for severe adverse conditions', () => {
      const currentWeather = createWeatherData(['hurricane', 'flooding']);
      const forecast = createForecast([
        ['hurricane'],
        ['flooding'],
        ['excessive-rain'],
      ]);

      const risk = priceAnalyzer.calculateRiskLevel(currentWeather, forecast);
      expect(risk).toBe('critical');
    });

    test('should return high for moderate adverse conditions', () => {
      const currentWeather = createWeatherData(['drought']);
      const forecast = createForecast([['drought'], ['normal'], ['normal']]);

      const risk = priceAnalyzer.calculateRiskLevel(currentWeather, forecast);
      expect(risk).toBe('high');
    });

    test('should return moderate for some adverse conditions', () => {
      const currentWeather = createWeatherData(['normal']);
      const forecast = createForecast([['frost'], ['normal'], ['normal']]);

      const risk = priceAnalyzer.calculateRiskLevel(currentWeather, forecast);
      expect(risk).toBe('moderate');
    });

    test('should return low for optimal conditions', () => {
      const currentWeather = createWeatherData(['optimal']);
      const forecast = createForecast([['optimal'], ['normal'], ['optimal']]);

      const risk = priceAnalyzer.calculateRiskLevel(currentWeather, forecast);
      expect(risk).toBe('low');
    });
  });

  describe('generateRecommendation', () => {
    test('should recommend no action for low confidence', () => {
      const priceImpact = {
        direction: 'bullish' as const,
        magnitude: 10,
        confidence: 0.3,
      };
      const riskLevel: RiskLevel = 'moderate';

      const recommendation = priceAnalyzer.generateRecommendation(
        priceImpact,
        riskLevel
      );

      expect(recommendation).toContain('Insufficient data');
    });

    test('should recommend monitoring for neutral conditions', () => {
      const priceImpact = {
        direction: 'neutral' as const,
        magnitude: 2,
        confidence: 0.8,
      };
      const riskLevel: RiskLevel = 'low';

      const recommendation = priceAnalyzer.generateRecommendation(
        priceImpact,
        riskLevel
      );

      expect(recommendation).toContain('stable');
    });

    test('should recommend strong action for high magnitude and confidence', () => {
      const priceImpact = {
        direction: 'bullish' as const,
        magnitude: 15,
        confidence: 0.85,
      };
      const riskLevel: RiskLevel = 'high';

      const recommendation = priceAnalyzer.generateRecommendation(
        priceImpact,
        riskLevel
      );

      expect(recommendation).toContain('Strong');
      expect(recommendation).toContain('bullish');
      expect(recommendation).toContain('long');
    });

    test('should recommend moderate action for medium magnitude', () => {
      const priceImpact = {
        direction: 'bearish' as const,
        magnitude: 7,
        confidence: 0.7,
      };
      const riskLevel: RiskLevel = 'moderate';

      const recommendation = priceAnalyzer.generateRecommendation(
        priceImpact,
        riskLevel
      );

      expect(recommendation).toContain('Moderate');
      expect(recommendation).toContain('bearish');
      expect(recommendation).toContain('short');
    });

    test('should include immediate urgency for critical risk', () => {
      const priceImpact = {
        direction: 'bullish' as const,
        magnitude: 12,
        confidence: 0.8,
      };
      const riskLevel: RiskLevel = 'critical';

      const recommendation = priceAnalyzer.generateRecommendation(
        priceImpact,
        riskLevel
      );

      expect(recommendation).toContain('immediate');
    });
  });

  describe('generateAlerts', () => {
    test('should generate drought alert', () => {
      const currentWeather = createWeatherData(['drought']);
      const forecast = createForecast([['normal']]);

      const alerts = priceAnalyzer.generateAlerts(
        currentWeather,
        forecast,
        'cocoa',
        'west-africa'
      );

      expect(alerts.length).toBeGreaterThan(0);
      expect(alerts.some((a) => a.includes('DROUGHT'))).toBe(true);
    });

    test('should generate flood alert', () => {
      const currentWeather = createWeatherData(['flooding']);
      const forecast = createForecast([['normal']]);

      const alerts = priceAnalyzer.generateAlerts(
        currentWeather,
        forecast,
        'wheat',
        'us-wheat-belt'
      );

      expect(alerts.some((a) => a.includes('FLOOD'))).toBe(true);
    });

    test('should generate hurricane alert', () => {
      const currentWeather = createWeatherData(['hurricane']);
      const forecast = createForecast([['normal']]);

      const alerts = priceAnalyzer.generateAlerts(
        currentWeather,
        forecast,
        'sugar',
        'south-america'
      );

      expect(alerts.some((a) => a.includes('HURRICANE'))).toBe(true);
    });

    test('should generate frost alert', () => {
      const currentWeather = createWeatherData(['frost']);
      const forecast = createForecast([['normal']]);

      const alerts = priceAnalyzer.generateAlerts(
        currentWeather,
        forecast,
        'orange-juice',
        'us-wheat-belt'
      );

      expect(alerts.some((a) => a.includes('FROST'))).toBe(true);
    });

    test('should generate forecast warning for upcoming adverse conditions', () => {
      const currentWeather = createWeatherData(['normal']);
      const forecast = createForecast([
        ['normal'],
        ['drought'],
        ['drought'],
      ]);

      const alerts = priceAnalyzer.generateAlerts(
        currentWeather,
        forecast,
        'corn',
        'us-corn-belt'
      );

      expect(alerts.some((a) => a.includes('FORECAST WARNING'))).toBe(true);
    });

    test('should return empty array for optimal conditions', () => {
      const currentWeather = createWeatherData(['optimal']);
      const forecast = createForecast([['optimal'], ['optimal']]);

      const alerts = priceAnalyzer.generateAlerts(
        currentWeather,
        forecast,
        'soybeans',
        'brazil'
      );

      expect(alerts.length).toBe(0);
    });

    test('should include commodity and region in alerts', () => {
      const currentWeather = createWeatherData(['drought']);
      const forecast = createForecast([['normal']]);

      const alerts = priceAnalyzer.generateAlerts(
        currentWeather,
        forecast,
        'cocoa',
        'west-africa'
      );

      expect(alerts.some((a) => a.includes('cocoa'))).toBe(true);
      expect(alerts.some((a) => a.includes('west-africa'))).toBe(true);
    });
  });
});
