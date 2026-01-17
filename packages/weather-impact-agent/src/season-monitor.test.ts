/**
 * Tests for SeasonMonitor
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { SeasonMonitor } from './season-monitor';
import type { WeatherCondition } from './types';

describe('SeasonMonitor', () => {
  let seasonMonitor: SeasonMonitor;

  beforeEach(() => {
    seasonMonitor = new SeasonMonitor();
  });

  describe('getSeasonStatus', () => {
    test('should return season status for cocoa in west africa', () => {
      const currentWeather: WeatherCondition[] = ['optimal'];
      const deviation = 0.1;

      const status = seasonMonitor.getSeasonStatus(
        'cocoa',
        'west-africa',
        currentWeather,
        deviation
      );

      expect(status).toBeDefined();
      expect(status.commodity).toBe('cocoa');
      expect(status.region).toBe('west-africa');
      expect(status.currentStage).toBeDefined();
      expect(status.stageProgress).toBeGreaterThanOrEqual(0);
      expect(status.stageProgress).toBeLessThanOrEqual(1);
      expect(status.weatherConditions.current).toEqual(currentWeather);
      expect(status.weatherConditions.optimal).toBeInstanceOf(Array);
      expect(status.weatherConditions.deviation).toBe(deviation);
      expect(status.yieldForecast).toBeDefined();
      expect(status.criticalDates).toBeInstanceOf(Array);
    });

    test('should return season status for wheat in us wheat belt', () => {
      const currentWeather: WeatherCondition[] = ['normal'];
      const deviation = 0.3;

      const status = seasonMonitor.getSeasonStatus(
        'wheat',
        'us-wheat-belt',
        currentWeather,
        deviation
      );

      expect(status.commodity).toBe('wheat');
      expect(status.region).toBe('us-wheat-belt');
      expect(status.currentStage).toBeDefined();
    });

    test('should return season status for corn in us corn belt', () => {
      const currentWeather: WeatherCondition[] = ['optimal'];
      const deviation = 0.2;

      const status = seasonMonitor.getSeasonStatus(
        'corn',
        'us-corn-belt',
        currentWeather,
        deviation
      );

      expect(status.commodity).toBe('corn');
      expect(status.region).toBe('us-corn-belt');
      expect(status.currentStage).toBeDefined();
    });

    test('should calculate yield forecast correctly with optimal conditions', () => {
      const currentWeather: WeatherCondition[] = ['optimal'];
      const deviation = 0.1;

      const status = seasonMonitor.getSeasonStatus(
        'soybeans',
        'us-corn-belt',
        currentWeather,
        deviation
      );

      expect(status.yieldForecast.expected).toBeGreaterThan(95);
      expect(status.yieldForecast.confidence).toBeGreaterThan(0);
      expect(status.yieldForecast.confidence).toBeLessThanOrEqual(1);
      expect(status.yieldForecast.factors).toBeInstanceOf(Array);
      expect(status.yieldForecast.factors.length).toBeGreaterThan(0);
    });

    test('should reduce yield forecast for drought conditions', () => {
      const currentWeather: WeatherCondition[] = ['drought'];
      const deviation = 0.7;

      const status = seasonMonitor.getSeasonStatus(
        'cocoa',
        'west-africa',
        currentWeather,
        deviation
      );

      expect(status.yieldForecast.expected).toBeLessThan(100);
      expect(
        status.yieldForecast.factors.some((f) => f.includes('Drought'))
      ).toBe(true);
    });

    test('should reduce yield forecast for flooding conditions', () => {
      const currentWeather: WeatherCondition[] = ['flooding'];
      const deviation = 0.8;

      const status = seasonMonitor.getSeasonStatus(
        'wheat',
        'us-wheat-belt',
        currentWeather,
        deviation
      );

      expect(status.yieldForecast.expected).toBeLessThan(100);
      expect(
        status.yieldForecast.factors.some((f) => f.includes('Flooding'))
      ).toBe(true);
    });

    test('should reduce yield forecast significantly for frost', () => {
      const currentWeather: WeatherCondition[] = ['frost'];
      const deviation = 0.6;

      const status = seasonMonitor.getSeasonStatus(
        'corn',
        'us-corn-belt',
        currentWeather,
        deviation
      );

      expect(status.yieldForecast.expected).toBeLessThan(100);
      expect(
        status.yieldForecast.factors.some((f) => f.includes('Frost'))
      ).toBe(true);
    });

    test('should provide critical dates for future stages', () => {
      const currentWeather: WeatherCondition[] = ['normal'];
      const deviation = 0.3;

      const status = seasonMonitor.getSeasonStatus(
        'wheat',
        'us-wheat-belt',
        currentWeather,
        deviation
      );

      expect(status.criticalDates).toBeInstanceOf(Array);

      // Should have at least some critical dates
      if (status.criticalDates.length > 0) {
        const criticalDate = status.criticalDates[0];
        expect(criticalDate.date).toBeDefined();
        expect(criticalDate.event).toBeDefined();
        expect(criticalDate.importance).toBeDefined();
        expect(['low', 'medium', 'high', 'critical']).toContain(
          criticalDate.importance
        );
      }
    });

    test('should mark flowering and harvest as critical importance', () => {
      const currentWeather: WeatherCondition[] = ['normal'];
      const deviation = 0.2;

      const status = seasonMonitor.getSeasonStatus(
        'cocoa',
        'west-africa',
        currentWeather,
        deviation
      );

      const criticalEvents = status.criticalDates.filter(
        (d) => d.importance === 'critical'
      );

      // Should have critical events (flowering or harvest)
      if (criticalEvents.length > 0) {
        expect(
          criticalEvents.some(
            (e) => e.event.includes('flowering') || e.event.includes('harvest')
          )
        ).toBe(true);
      }
    });

    test('should calculate deviation impact on yield', () => {
      const currentWeather: WeatherCondition[] = ['normal'];
      const lowDeviation = 0.2;
      const highDeviation = 0.8;

      const lowDeviationStatus = seasonMonitor.getSeasonStatus(
        'corn',
        'us-corn-belt',
        currentWeather,
        lowDeviation
      );

      const highDeviationStatus = seasonMonitor.getSeasonStatus(
        'corn',
        'us-corn-belt',
        currentWeather,
        highDeviation
      );

      expect(lowDeviationStatus.yieldForecast.expected).toBeGreaterThan(
        highDeviationStatus.yieldForecast.expected
      );
    });

    test('should handle multiple adverse conditions', () => {
      const currentWeather: WeatherCondition[] = ['drought', 'heatwave'];
      const deviation = 0.7;

      const status = seasonMonitor.getSeasonStatus(
        'wheat',
        'us-wheat-belt',
        currentWeather,
        deviation
      );

      // Yield should be significantly reduced
      expect(status.yieldForecast.expected).toBeLessThan(80);
      expect(status.yieldForecast.factors.length).toBeGreaterThan(1);
    });

    test('should provide bonus for optimal conditions', () => {
      const optimalWeather: WeatherCondition[] = ['optimal'];
      const normalWeather: WeatherCondition[] = ['normal'];
      const deviation = 0.1;

      const optimalStatus = seasonMonitor.getSeasonStatus(
        'soybeans',
        'us-corn-belt',
        optimalWeather,
        deviation
      );

      const normalStatus = seasonMonitor.getSeasonStatus(
        'soybeans',
        'us-corn-belt',
        normalWeather,
        deviation
      );

      expect(optimalStatus.yieldForecast.expected).toBeGreaterThanOrEqual(
        normalStatus.yieldForecast.expected
      );
    });

    test('should ensure yield stays within reasonable bounds', () => {
      const extremeWeather: WeatherCondition[] = [
        'drought',
        'flooding',
        'frost',
        'heatwave',
      ];
      const deviation = 1.0;

      const status = seasonMonitor.getSeasonStatus(
        'cocoa',
        'west-africa',
        extremeWeather,
        deviation
      );

      // Even with extreme conditions, yield should stay >= 30%
      expect(status.yieldForecast.expected).toBeGreaterThanOrEqual(30);
      // And never exceed 110%
      expect(status.yieldForecast.expected).toBeLessThanOrEqual(110);
    });

    test('should provide higher confidence in critical stages', () => {
      const currentWeather: WeatherCondition[] = ['normal'];
      const deviation = 0.3;

      const status = seasonMonitor.getSeasonStatus(
        'wheat',
        'us-wheat-belt',
        currentWeather,
        deviation
      );

      expect(status.yieldForecast.confidence).toBeGreaterThan(0.3);
      expect(status.yieldForecast.confidence).toBeLessThanOrEqual(0.9);
    });

    test('should handle coffee in south america', () => {
      const currentWeather: WeatherCondition[] = ['optimal'];
      const deviation = 0.2;

      const status = seasonMonitor.getSeasonStatus(
        'coffee',
        'south-america',
        currentWeather,
        deviation
      );

      expect(status.commodity).toBe('coffee');
      expect(status.region).toBe('south-america');
      expect(status.currentStage).toBeDefined();
    });

    test('should use default config for unsupported commodity-region pairs', () => {
      const currentWeather: WeatherCondition[] = ['normal'];
      const deviation = 0.3;

      const status = seasonMonitor.getSeasonStatus(
        'rice',
        'europe',
        currentWeather,
        deviation
      );

      // Should still return valid status with default config
      expect(status.commodity).toBe('rice');
      expect(status.region).toBe('europe');
      expect(status.currentStage).toBeDefined();
      expect(status.yieldForecast).toBeDefined();
    });
  });
});
