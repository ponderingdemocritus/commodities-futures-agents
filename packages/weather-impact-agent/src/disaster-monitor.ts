/**
 * Natural Disaster Monitor for tracking extreme weather events
 */

import type {
  Region,
  Commodity,
  RiskLevel,
  NaturalDisasterAlert,
  WeatherData,
  WeatherForecast,
} from './types';

export class DisasterMonitor {
  private activeAlerts: Map<string, NaturalDisasterAlert>;

  constructor() {
    this.activeAlerts = new Map();
  }

  /**
   * Monitor regions for natural disasters
   */
  monitorRegions(
    regions: Region[],
    weatherData: Map<Region, WeatherData>,
    forecasts: Map<Region, WeatherForecast>
  ): NaturalDisasterAlert[] {
    const alerts: NaturalDisasterAlert[] = [];

    for (const region of regions) {
      const current = weatherData.get(region);
      const forecast = forecasts.get(region);

      if (!current || !forecast) continue;

      // Check for current disasters
      const currentAlerts = this.detectDisasters(region, current);
      alerts.push(...currentAlerts);

      // Check forecast for upcoming disasters
      for (const day of forecast.data.slice(0, 7)) {
        const forecastAlerts = this.detectDisasters(region, day);
        alerts.push(...forecastAlerts);
      }
    }

    // Update active alerts
    this.updateActiveAlerts(alerts);

    return Array.from(this.activeAlerts.values());
  }

  /**
   * Get active alerts for specific regions
   */
  getActiveAlerts(regions?: Region[]): NaturalDisasterAlert[] {
    const alerts = Array.from(this.activeAlerts.values());

    if (!regions) return alerts;

    return alerts.filter((alert) =>
      alert.affectedRegions.some((r) => regions.includes(r))
    );
  }

  /**
   * Add update to an existing alert
   */
  updateAlert(alertId: string, message: string): void {
    const alert = this.activeAlerts.get(alertId);
    if (alert) {
      alert.updates.push({
        timestamp: new Date().toISOString(),
        message,
      });
    }
  }

  // Private helper methods

  private detectDisasters(
    region: Region,
    weather: WeatherData
  ): NaturalDisasterAlert[] {
    const alerts: NaturalDisasterAlert[] = [];

    // Drought detection
    if (weather.conditions.includes('drought')) {
      alerts.push(
        this.createAlert('drought', region, weather.date, 'high', 30)
      );
    }

    // Flood detection
    if (weather.conditions.includes('flooding')) {
      alerts.push(
        this.createAlert('flood', region, weather.date, 'critical', 7)
      );
    }

    // Hurricane detection
    if (weather.conditions.includes('hurricane')) {
      alerts.push(
        this.createAlert('hurricane', region, weather.date, 'critical', 3)
      );
    }

    // Frost detection
    if (weather.conditions.includes('frost')) {
      alerts.push(
        this.createAlert('frost', region, weather.date, 'high', 1)
      );
    }

    // Heatwave detection
    if (weather.conditions.includes('heatwave')) {
      alerts.push(
        this.createAlert('heatwave', region, weather.date, 'high', 14)
      );
    }

    return alerts;
  }

  private createAlert(
    type: NaturalDisasterAlert['type'],
    region: Region,
    date: string,
    severity: RiskLevel,
    duration: number
  ): NaturalDisasterAlert {
    const id = `${type}-${region}-${date}`;
    const affectedCommodities = this.getAffectedCommodities(region);
    const priceImpact = this.estimatePriceImpact(type, affectedCommodities, severity);
    const actions = this.getRecommendedActions(type, severity);

    return {
      id,
      type,
      severity,
      affectedRegions: [region],
      affectedCommodities,
      startDate: date,
      expectedDuration: duration,
      priceImpact,
      recommendedActions: actions,
      updates: [
        {
          timestamp: new Date().toISOString(),
          message: `${type} alert created for ${region} with ${severity} severity`,
        },
      ],
    };
  }

  private getAffectedCommodities(region: Region): Commodity[] {
    const commodityMap: Record<Region, Commodity[]> = {
      'west-africa': ['cocoa', 'coffee'],
      'south-america': ['coffee', 'soybeans', 'corn', 'sugar'],
      'us-corn-belt': ['corn', 'soybeans'],
      'us-wheat-belt': ['wheat'],
      argentina: ['soybeans', 'wheat', 'corn'],
      brazil: ['coffee', 'soybeans', 'sugar', 'corn'],
      'southeast-asia': ['rice'],
      india: ['rice', 'cotton', 'wheat'],
      australia: ['wheat'],
      europe: ['wheat'],
    };

    return commodityMap[region] || [];
  }

  private estimatePriceImpact(
    type: NaturalDisasterAlert['type'],
    commodities: Commodity[],
    severity: RiskLevel
  ): NaturalDisasterAlert['priceImpact'] {
    const baseImpact: Record<NaturalDisasterAlert['type'], number> = {
      drought: 12,
      flood: 10,
      hurricane: 15,
      frost: 8,
      heatwave: 6,
      wildfire: 7,
    };

    const severityMultiplier: Record<RiskLevel, number> = {
      low: 0.5,
      moderate: 0.75,
      high: 1.0,
      critical: 1.5,
    };

    const impact = baseImpact[type] * severityMultiplier[severity];

    return commodities.map((commodity) => ({
      commodity,
      estimatedImpact: impact,
      confidence: severity === 'critical' || severity === 'high' ? 0.8 : 0.6,
    }));
  }

  private getRecommendedActions(
    type: NaturalDisasterAlert['type'],
    severity: RiskLevel
  ): string[] {
    const actions: string[] = [];

    if (severity === 'critical' || severity === 'high') {
      actions.push('Consider immediate position adjustments');
      actions.push('Implement tight stop-loss orders');
    }

    switch (type) {
      case 'drought':
        actions.push('Monitor soil moisture levels closely');
        actions.push('Track irrigation water availability');
        actions.push('Consider long positions in affected commodities');
        break;

      case 'flood':
        actions.push('Assess crop damage extent');
        actions.push('Monitor transportation disruptions');
        actions.push('Consider long positions if supply disruption expected');
        break;

      case 'hurricane':
        actions.push('Monitor storm path and intensity');
        actions.push('Assess port and transportation impacts');
        actions.push('Consider volatility increase in affected commodities');
        break;

      case 'frost':
        actions.push('Assess crop damage immediately');
        actions.push('Monitor temperature forecasts closely');
        actions.push('Consider immediate long positions if damage confirmed');
        break;

      case 'heatwave':
        actions.push('Monitor crop stress indicators');
        actions.push('Track irrigation demand');
        actions.push('Watch for yield reduction forecasts');
        break;

      case 'wildfire':
        actions.push('Monitor fire containment status');
        actions.push('Assess smoke damage to crops');
        actions.push('Track evacuation and transport impacts');
        break;
    }

    if (severity !== 'critical') {
      actions.push('Continue monitoring situation for changes');
    }

    return actions;
  }

  private updateActiveAlerts(newAlerts: NaturalDisasterAlert[]): void {
    // Add new alerts
    for (const alert of newAlerts) {
      const existing = this.activeAlerts.get(alert.id);
      if (existing) {
        // Update existing alert
        existing.updates.push(...alert.updates);
      } else {
        this.activeAlerts.set(alert.id, alert);
      }
    }

    // Remove expired alerts (older than their expected duration)
    const now = new Date();
    for (const [id, alert] of this.activeAlerts.entries()) {
      const startDate = new Date(alert.startDate);
      const expiryDate = new Date(startDate);
      expiryDate.setDate(expiryDate.getDate() + alert.expectedDuration);

      if (now > expiryDate) {
        this.activeAlerts.delete(id);
      }
    }
  }
}
