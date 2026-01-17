/**
 * Tests for DisasterMonitor
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { DisasterMonitor } from './disaster-monitor';
import type { Region, WeatherData, WeatherForecast } from './types';

describe('DisasterMonitor', () => {
  let disasterMonitor: DisasterMonitor;

  beforeEach(() => {
    disasterMonitor = new DisasterMonitor();
  });

  const createWeatherData = (
    date: string,
    conditions: string[]
  ): WeatherData => ({
    date,
    temperature: { min: 20, max: 30, avg: 25 },
    precipitation: 30,
    humidity: 70,
    windSpeed: 15,
    conditions: conditions as any,
  });

  const getTodayDate = (): string => {
    return new Date().toISOString().split('T')[0];
  };

  const getFutureDate = (daysAhead: number): string => {
    const date = new Date();
    date.setDate(date.getDate() + daysAhead);
    return date.toISOString().split('T')[0];
  };

  const createForecast = (
    forecastDate: string,
    dataArray: WeatherData[]
  ): WeatherForecast => ({
    forecastDate,
    data: dataArray,
    confidence: 0.8,
  });

  describe('monitorRegions', () => {
    test('should detect drought disasters', () => {
      const regions: Region[] = ['west-africa'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      const today = getTodayDate();
      weatherData.set(
        'west-africa',
        createWeatherData(today, ['drought'])
      );
      forecasts.set(
        'west-africa',
        createForecast(today, [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );

      const alerts = disasterMonitor.monitorRegions(
        regions,
        weatherData,
        forecasts
      );

      expect(alerts.length).toBeGreaterThan(0);
      expect(alerts.some((a) => a.type === 'drought')).toBe(true);
    });

    test('should detect flood disasters', () => {
      const regions: Region[] = ['us-corn-belt'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set(
        'us-corn-belt',
        createWeatherData(getTodayDate(), ['flooding'])
      );
      forecasts.set(
        'us-corn-belt',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );

      const alerts = disasterMonitor.monitorRegions(
        regions,
        weatherData,
        forecasts
      );

      expect(alerts.some((a) => a.type === 'flood')).toBe(true);
      expect(alerts.some((a) => a.severity === 'critical')).toBe(true);
    });

    test('should detect hurricane disasters', () => {
      const regions: Region[] = ['south-america'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set(
        'south-america',
        createWeatherData(getTodayDate(), ['hurricane'])
      );
      forecasts.set(
        'south-america',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );

      const alerts = disasterMonitor.monitorRegions(
        regions,
        weatherData,
        forecasts
      );

      expect(alerts.some((a) => a.type === 'hurricane')).toBe(true);
      expect(alerts.some((a) => a.severity === 'critical')).toBe(true);
    });

    test('should detect frost disasters', () => {
      const regions: Region[] = ['us-wheat-belt'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set(
        'us-wheat-belt',
        createWeatherData(getTodayDate(), ['frost'])
      );
      forecasts.set(
        'us-wheat-belt',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );

      const alerts = disasterMonitor.monitorRegions(
        regions,
        weatherData,
        forecasts
      );

      expect(alerts.some((a) => a.type === 'frost')).toBe(true);
      expect(alerts.some((a) => a.severity === 'high')).toBe(true);
    });

    test('should detect heatwave disasters', () => {
      const regions: Region[] = ['australia'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set(
        'australia',
        createWeatherData(getTodayDate(), ['heatwave'])
      );
      forecasts.set(
        'australia',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );

      const alerts = disasterMonitor.monitorRegions(
        regions,
        weatherData,
        forecasts
      );

      expect(alerts.some((a) => a.type === 'heatwave')).toBe(true);
    });

    test('should monitor multiple regions', () => {
      const regions: Region[] = ['west-africa', 'us-corn-belt'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set(
        'west-africa',
        createWeatherData(getTodayDate(), ['drought'])
      );
      weatherData.set(
        'us-corn-belt',
        createWeatherData(getTodayDate(), ['flooding'])
      );

      forecasts.set(
        'west-africa',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );
      forecasts.set(
        'us-corn-belt',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );

      const alerts = disasterMonitor.monitorRegions(
        regions,
        weatherData,
        forecasts
      );

      expect(alerts.length).toBeGreaterThanOrEqual(2);
      expect(alerts.some((a) => a.type === 'drought')).toBe(true);
      expect(alerts.some((a) => a.type === 'flood')).toBe(true);
    });

    test('should detect disasters in forecast data', () => {
      const regions: Region[] = ['brazil'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set('brazil', createWeatherData(getTodayDate(), ['normal']));
      forecasts.set(
        'brazil',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['drought']),
          createWeatherData(getFutureDate(2), ['drought']),
        ])
      );

      const alerts = disasterMonitor.monitorRegions(
        regions,
        weatherData,
        forecasts
      );

      expect(alerts.some((a) => a.type === 'drought')).toBe(true);
    });

    test('should not create alerts for optimal conditions', () => {
      const regions: Region[] = ['argentina'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set('argentina', createWeatherData(getTodayDate(), ['optimal']));
      forecasts.set(
        'argentina',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['optimal']),
        ])
      );

      const alerts = disasterMonitor.monitorRegions(
        regions,
        weatherData,
        forecasts
      );

      expect(alerts.length).toBe(0);
    });
  });

  describe('getActiveAlerts', () => {
    test('should return all active alerts when no regions specified', () => {
      const regions: Region[] = ['west-africa', 'us-corn-belt'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set(
        'west-africa',
        createWeatherData(getTodayDate(), ['drought'])
      );
      weatherData.set(
        'us-corn-belt',
        createWeatherData(getTodayDate(), ['flooding'])
      );

      forecasts.set(
        'west-africa',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );
      forecasts.set(
        'us-corn-belt',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );

      disasterMonitor.monitorRegions(regions, weatherData, forecasts);
      const alerts = disasterMonitor.getActiveAlerts();

      expect(alerts.length).toBeGreaterThanOrEqual(2);
    });

    test('should filter alerts by regions', () => {
      const regions: Region[] = ['west-africa', 'us-corn-belt'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set(
        'west-africa',
        createWeatherData(getTodayDate(), ['drought'])
      );
      weatherData.set(
        'us-corn-belt',
        createWeatherData(getTodayDate(), ['flooding'])
      );

      forecasts.set(
        'west-africa',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );
      forecasts.set(
        'us-corn-belt',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );

      disasterMonitor.monitorRegions(regions, weatherData, forecasts);
      const westAfricaAlerts = disasterMonitor.getActiveAlerts(['west-africa']);

      expect(
        westAfricaAlerts.every((a) => a.affectedRegions.includes('west-africa'))
      ).toBe(true);
    });
  });

  describe('updateAlert', () => {
    test('should add update to existing alert', () => {
      const regions: Region[] = ['india'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set('india', createWeatherData(getTodayDate(), ['drought']));
      forecasts.set(
        'india',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );

      disasterMonitor.monitorRegions(regions, weatherData, forecasts);
      const alerts = disasterMonitor.getActiveAlerts();

      expect(alerts.length).toBeGreaterThan(0);

      const alertId = alerts[0].id;
      const initialUpdateCount = alerts[0].updates.length;

      disasterMonitor.updateAlert(alertId, 'Drought intensifying');

      const updatedAlerts = disasterMonitor.getActiveAlerts();
      const updatedAlert = updatedAlerts.find((a) => a.id === alertId);

      expect(updatedAlert).toBeDefined();
      expect(updatedAlert!.updates.length).toBe(initialUpdateCount + 1);
      expect(updatedAlert!.updates[updatedAlert!.updates.length - 1].message).toBe(
        'Drought intensifying'
      );
    });
  });

  describe('alert properties', () => {
    test('should include affected commodities based on region', () => {
      const regions: Region[] = ['west-africa'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set(
        'west-africa',
        createWeatherData(getTodayDate(), ['drought'])
      );
      forecasts.set(
        'west-africa',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );

      const alerts = disasterMonitor.monitorRegions(
        regions,
        weatherData,
        forecasts
      );

      const droughtAlert = alerts.find((a) => a.type === 'drought');
      expect(droughtAlert).toBeDefined();
      expect(droughtAlert!.affectedCommodities).toBeInstanceOf(Array);
      expect(droughtAlert!.affectedCommodities.length).toBeGreaterThan(0);
      // West Africa produces cocoa and coffee
      expect(droughtAlert!.affectedCommodities).toContain('cocoa');
    });

    test('should estimate price impact for affected commodities', () => {
      const regions: Region[] = ['us-corn-belt'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set(
        'us-corn-belt',
        createWeatherData(getTodayDate(), ['flooding'])
      );
      forecasts.set(
        'us-corn-belt',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );

      const alerts = disasterMonitor.monitorRegions(
        regions,
        weatherData,
        forecasts
      );

      const floodAlert = alerts.find((a) => a.type === 'flood');
      expect(floodAlert).toBeDefined();
      expect(floodAlert!.priceImpact).toBeInstanceOf(Array);
      expect(floodAlert!.priceImpact.length).toBeGreaterThan(0);

      const impact = floodAlert!.priceImpact[0];
      expect(impact.commodity).toBeDefined();
      expect(impact.estimatedImpact).toBeGreaterThan(0);
      expect(impact.confidence).toBeGreaterThan(0);
      expect(impact.confidence).toBeLessThanOrEqual(1);
    });

    test('should provide recommended actions', () => {
      const regions: Region[] = ['australia'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set(
        'australia',
        createWeatherData(getTodayDate(), ['heatwave'])
      );
      forecasts.set(
        'australia',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );

      const alerts = disasterMonitor.monitorRegions(
        regions,
        weatherData,
        forecasts
      );

      const heatwaveAlert = alerts.find((a) => a.type === 'heatwave');
      expect(heatwaveAlert).toBeDefined();
      expect(heatwaveAlert!.recommendedActions).toBeInstanceOf(Array);
      expect(heatwaveAlert!.recommendedActions.length).toBeGreaterThan(0);
    });

    test('should set expected duration for disasters', () => {
      const regions: Region[] = ['brazil'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set('brazil', createWeatherData(getTodayDate(), ['frost']));
      forecasts.set(
        'brazil',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );

      const alerts = disasterMonitor.monitorRegions(
        regions,
        weatherData,
        forecasts
      );

      const frostAlert = alerts.find((a) => a.type === 'frost');
      expect(frostAlert).toBeDefined();
      expect(frostAlert!.expectedDuration).toBeGreaterThan(0);
    });

    test('should include initial update message', () => {
      const regions: Region[] = ['argentina'];
      const weatherData = new Map<Region, WeatherData>();
      const forecasts = new Map<Region, WeatherForecast>();

      weatherData.set(
        'argentina',
        createWeatherData(getTodayDate(), ['drought'])
      );
      forecasts.set(
        'argentina',
        createForecast(getTodayDate(), [
          createWeatherData(getFutureDate(1), ['normal']),
        ])
      );

      const alerts = disasterMonitor.monitorRegions(
        regions,
        weatherData,
        forecasts
      );

      const droughtAlert = alerts.find((a) => a.type === 'drought');
      expect(droughtAlert).toBeDefined();
      expect(droughtAlert!.updates).toBeInstanceOf(Array);
      expect(droughtAlert!.updates.length).toBeGreaterThan(0);
      expect(droughtAlert!.updates[0].timestamp).toBeDefined();
      expect(droughtAlert!.updates[0].message).toBeDefined();
    });
  });
});
