/**
 * Tests for WeatherService
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { WeatherService } from './weather-service';
import type { Region, Commodity, Timeframe } from './types';

describe('WeatherService', () => {
  let weatherService: WeatherService;

  beforeEach(() => {
    weatherService = new WeatherService(undefined, 30);
  });

  describe('getCurrentWeather', () => {
    test('should return weather data for a region', async () => {
      const weather = await weatherService.getCurrentWeather('west-africa');

      expect(weather).toBeDefined();
      expect(weather.date).toBeDefined();
      expect(weather.temperature).toBeDefined();
      expect(weather.temperature.min).toBeLessThan(weather.temperature.max);
      expect(weather.precipitation).toBeGreaterThanOrEqual(0);
      expect(weather.humidity).toBeGreaterThanOrEqual(0);
      expect(weather.humidity).toBeLessThanOrEqual(100);
      expect(weather.windSpeed).toBeGreaterThanOrEqual(0);
      expect(weather.conditions).toBeInstanceOf(Array);
      expect(weather.conditions.length).toBeGreaterThan(0);
    });

    test('should cache weather data', async () => {
      const weather1 = await weatherService.getCurrentWeather('us-corn-belt');
      const weather2 = await weatherService.getCurrentWeather('us-corn-belt');

      // Should return the same data from cache
      expect(weather1.date).toBe(weather2.date);
      expect(weather1.temperature.avg).toBe(weather2.temperature.avg);
    });

    test('should return different data for different regions', async () => {
      const westAfrica = await weatherService.getCurrentWeather('west-africa');
      const europe = await weatherService.getCurrentWeather('europe');

      // Temperature should be different based on region
      expect(westAfrica.temperature.avg).not.toBe(europe.temperature.avg);
    });
  });

  describe('getWeatherForecast', () => {
    test('should return forecast for specified timeframe', async () => {
      const forecast = await weatherService.getWeatherForecast('brazil', '7-day');

      expect(forecast).toBeDefined();
      expect(forecast.forecastDate).toBeDefined();
      expect(forecast.data).toBeInstanceOf(Array);
      expect(forecast.data.length).toBe(7);
      expect(forecast.confidence).toBeGreaterThan(0);
      expect(forecast.confidence).toBeLessThanOrEqual(1);
    });

    test('should return correct number of days for each timeframe', async () => {
      const timeframes: { timeframe: Timeframe; expectedDays: number }[] = [
        { timeframe: 'current', expectedDays: 1 },
        { timeframe: '7-day', expectedDays: 7 },
        { timeframe: '14-day', expectedDays: 14 },
        { timeframe: '30-day', expectedDays: 30 },
        { timeframe: '90-day', expectedDays: 90 },
      ];

      for (const { timeframe, expectedDays } of timeframes) {
        const forecast = await weatherService.getWeatherForecast(
          'argentina',
          timeframe
        );
        expect(forecast.data.length).toBe(expectedDays);
      }
    });

    test('should have decreasing confidence for longer timeframes', async () => {
      const shortForecast = await weatherService.getWeatherForecast(
        'india',
        '7-day'
      );
      const longForecast = await weatherService.getWeatherForecast(
        'india',
        '90-day'
      );

      expect(shortForecast.confidence).toBeGreaterThan(longForecast.confidence);
    });
  });

  describe('getHistoricalCorrelations', () => {
    test('should return correlations for commodity and region', async () => {
      const correlations = await weatherService.getHistoricalCorrelations(
        'cocoa',
        'west-africa'
      );

      expect(correlations).toBeInstanceOf(Array);
      expect(correlations.length).toBeGreaterThan(0);

      const correlation = correlations[0];
      expect(correlation.weatherPattern).toBeDefined();
      expect(typeof correlation.priceMovement).toBe('number');
      expect(typeof correlation.occurrences).toBe('number');
      expect(typeof correlation.averageImpact).toBe('number');
      expect(typeof correlation.timelag).toBe('number');
    });

    test('should cache correlations', async () => {
      const correlations1 = await weatherService.getHistoricalCorrelations(
        'wheat',
        'us-wheat-belt'
      );
      const correlations2 = await weatherService.getHistoricalCorrelations(
        'wheat',
        'us-wheat-belt'
      );

      expect(correlations1).toEqual(correlations2);
    });
  });

  describe('detectConditions', () => {
    test('should detect drought conditions', () => {
      const weatherData = {
        date: '2024-01-01',
        temperature: { min: 28, max: 38, avg: 33 },
        precipitation: 2,
        humidity: 30,
        windSpeed: 15,
        conditions: [],
      };

      const conditions = weatherService.detectConditions(weatherData);
      expect(conditions).toContain('drought');
    });

    test('should detect excessive rain', () => {
      const weatherData = {
        date: '2024-01-01',
        temperature: { min: 20, max: 25, avg: 22 },
        precipitation: 60,
        humidity: 90,
        windSpeed: 20,
        conditions: [],
      };

      const conditions = weatherService.detectConditions(weatherData);
      expect(conditions).toContain('excessive-rain');
    });

    test('should detect flooding', () => {
      const weatherData = {
        date: '2024-01-01',
        temperature: { min: 18, max: 23, avg: 20 },
        precipitation: 120,
        humidity: 95,
        windSpeed: 25,
        conditions: [],
      };

      const conditions = weatherService.detectConditions(weatherData);
      expect(conditions).toContain('flooding');
    });

    test('should detect frost', () => {
      const weatherData = {
        date: '2024-01-01',
        temperature: { min: -2, max: 5, avg: 1 },
        precipitation: 10,
        humidity: 70,
        windSpeed: 10,
        conditions: [],
      };

      const conditions = weatherService.detectConditions(weatherData);
      expect(conditions).toContain('frost');
    });

    test('should detect heatwave', () => {
      const weatherData = {
        date: '2024-01-01',
        temperature: { min: 32, max: 42, avg: 37 },
        precipitation: 5,
        humidity: 40,
        windSpeed: 12,
        conditions: [],
      };

      const conditions = weatherService.detectConditions(weatherData);
      expect(conditions).toContain('heatwave');
    });

    test('should detect hurricane', () => {
      const weatherData = {
        date: '2024-01-01',
        temperature: { min: 25, max: 30, avg: 27 },
        precipitation: 100,
        humidity: 95,
        windSpeed: 150,
        conditions: [],
      };

      const conditions = weatherService.detectConditions(weatherData);
      expect(conditions).toContain('hurricane');
    });

    test('should detect optimal conditions', () => {
      const weatherData = {
        date: '2024-01-01',
        temperature: { min: 18, max: 26, avg: 22 },
        precipitation: 30,
        humidity: 65,
        windSpeed: 15,
        conditions: [],
      };

      const conditions = weatherService.detectConditions(weatherData);
      expect(conditions).toContain('optimal');
    });

    test('should detect normal conditions when no extremes', () => {
      const weatherData = {
        date: '2024-01-01',
        temperature: { min: 15, max: 22, avg: 18 },
        precipitation: 15,
        humidity: 60,
        windSpeed: 18,
        conditions: [],
      };

      const conditions = weatherService.detectConditions(weatherData);
      expect(conditions).toContain('normal');
    });
  });

  describe('calculateDeviation', () => {
    test('should return high deviation for adverse conditions', () => {
      const current = ['drought', 'heatwave'];
      const optimal = ['optimal'];

      const deviation = weatherService.calculateDeviation(current, optimal);
      expect(deviation).toBeGreaterThanOrEqual(0.7);
    });

    test('should return low deviation for optimal conditions', () => {
      const current = ['optimal'];
      const optimal = ['optimal'];

      const deviation = weatherService.calculateDeviation(current, optimal);
      expect(deviation).toBeLessThanOrEqual(0.1);
    });

    test('should return moderate deviation for normal conditions', () => {
      const current = ['normal'];
      const optimal = ['optimal'];

      const deviation = weatherService.calculateDeviation(current, optimal);
      expect(deviation).toBeGreaterThan(0.1);
      expect(deviation).toBeLessThan(0.7);
    });
  });
});
