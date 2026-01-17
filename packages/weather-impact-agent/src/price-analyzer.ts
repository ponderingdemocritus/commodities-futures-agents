/**
 * Price Analyzer for weather-price correlation analysis
 */

import type {
  Commodity,
  Region,
  WeatherData,
  WeatherForecast,
  HistoricalCorrelation,
  RiskLevel,
} from './types';

export class PriceAnalyzer {
  /**
   * Analyze price impact based on weather conditions and historical correlations
   */
  analyzePriceImpact(
    commodity: Commodity,
    currentWeather: WeatherData,
    forecast: WeatherForecast,
    historicalCorrelations: HistoricalCorrelation[]
  ): {
    direction: 'bullish' | 'bearish' | 'neutral';
    magnitude: number;
    confidence: number;
  } {
    // Analyze current conditions
    const currentImpact = this.calculateCurrentImpact(
      currentWeather,
      historicalCorrelations
    );

    // Analyze forecast trends
    const forecastImpact = this.calculateForecastImpact(
      forecast,
      historicalCorrelations
    );

    // Combine current and forecast impacts
    const totalMagnitude = currentImpact.magnitude * 0.4 + forecastImpact.magnitude * 0.6;
    const avgConfidence = (currentImpact.confidence + forecastImpact.confidence) / 2;

    let direction: 'bullish' | 'bearish' | 'neutral' = 'neutral';
    if (totalMagnitude > 2) {
      direction = 'bullish';
    } else if (totalMagnitude < -1.5) {
      direction = 'bearish';
    }

    return {
      direction,
      magnitude: Math.abs(totalMagnitude),
      confidence: avgConfidence * forecast.confidence,
    };
  }

  /**
   * Calculate risk level based on weather conditions
   */
  calculateRiskLevel(
    currentWeather: WeatherData,
    forecast: WeatherForecast
  ): RiskLevel {
    const adverseConditions = [
      'drought',
      'excessive-rain',
      'flooding',
      'frost',
      'heatwave',
      'hurricane',
    ];

    // Count adverse conditions in current weather
    const currentAdverse = currentWeather.conditions.filter((c) =>
      adverseConditions.includes(c)
    ).length;

    // Count adverse conditions in forecast
    let forecastAdverse = 0;
    forecast.data.forEach((day) => {
      forecastAdverse += day.conditions.filter((c) =>
        adverseConditions.includes(c)
      ).length;
    });

    const avgForecastAdverse = forecastAdverse / forecast.data.length;

    // Calculate risk score
    const riskScore = currentAdverse * 0.6 + avgForecastAdverse * 0.4;

    if (riskScore >= 1.5) return 'critical';
    if (riskScore >= 0.7) return 'high';
    if (riskScore >= 0.1) return 'moderate';
    return 'low';
  }

  /**
   * Generate trading recommendation based on analysis
   */
  generateRecommendation(
    priceImpact: {
      direction: 'bullish' | 'bearish' | 'neutral';
      magnitude: number;
      confidence: number;
    },
    riskLevel: RiskLevel
  ): string {
    const { direction, magnitude, confidence } = priceImpact;

    if (confidence < 0.5) {
      return 'Insufficient data for reliable recommendation. Monitor conditions closely.';
    }

    if (direction === 'neutral') {
      return 'Weather conditions are stable. No significant price impact expected.';
    }

    const action = direction === 'bullish' ? 'long' : 'short';
    const urgency = riskLevel === 'critical' || riskLevel === 'high' ? 'immediate' : 'gradual';

    if (magnitude > 10 && confidence > 0.7) {
      return `Strong ${direction} signal. Consider ${urgency} ${action} positions. Risk: ${riskLevel}.`;
    }

    if (magnitude > 5 && confidence > 0.6) {
      return `Moderate ${direction} signal. Consider ${action} positions with tight stops. Risk: ${riskLevel}.`;
    }

    return `Weak ${direction} signal. Monitor conditions before taking positions. Risk: ${riskLevel}.`;
  }

  /**
   * Generate alerts based on weather conditions
   */
  generateAlerts(
    currentWeather: WeatherData,
    forecast: WeatherForecast,
    commodity: Commodity,
    region: Region
  ): string[] {
    const alerts: string[] = [];

    // Check for critical current conditions
    if (currentWeather.conditions.includes('drought')) {
      alerts.push(
        `DROUGHT ALERT: ${region} experiencing drought conditions. ${commodity} yields may be impacted.`
      );
    }

    if (currentWeather.conditions.includes('flooding')) {
      alerts.push(
        `FLOOD ALERT: ${region} experiencing flooding. ${commodity} crops at risk.`
      );
    }

    if (currentWeather.conditions.includes('hurricane')) {
      alerts.push(
        `HURRICANE ALERT: ${region} affected by hurricane. Severe ${commodity} crop damage possible.`
      );
    }

    if (currentWeather.conditions.includes('frost')) {
      alerts.push(
        `FROST ALERT: ${region} experiencing frost. ${commodity} crops vulnerable to damage.`
      );
    }

    if (currentWeather.conditions.includes('heatwave')) {
      alerts.push(
        `HEATWAVE ALERT: ${region} experiencing extreme heat. ${commodity} stress and yield reduction likely.`
      );
    }

    // Check forecast for upcoming risks
    const upcomingAdverse = forecast.data.slice(0, 7).some((day) =>
      day.conditions.some((c) =>
        ['drought', 'flooding', 'hurricane', 'frost', 'heatwave'].includes(c)
      )
    );

    if (upcomingAdverse) {
      alerts.push(
        `FORECAST WARNING: Adverse weather conditions expected in ${region} within 7 days. Monitor closely.`
      );
    }

    return alerts;
  }

  // Private helper methods

  private calculateCurrentImpact(
    weather: WeatherData,
    correlations: HistoricalCorrelation[]
  ): { magnitude: number; confidence: number } {
    let totalImpact = 0;
    let weightSum = 0;

    for (const condition of weather.conditions) {
      const correlation = correlations.find(
        (c) => c.weatherPattern === condition
      );

      if (correlation) {
        // Weight by number of historical occurrences
        const weight = Math.min(correlation.occurrences / 10, 1);
        totalImpact += correlation.averageImpact * weight;
        weightSum += weight;
      }
    }

    const magnitude = weightSum > 0 ? totalImpact / weightSum : 0;
    const confidence = Math.min(weightSum / weather.conditions.length, 1);

    return { magnitude, confidence };
  }

  private calculateForecastImpact(
    forecast: WeatherForecast,
    correlations: HistoricalCorrelation[]
  ): { magnitude: number; confidence: number } {
    let totalMagnitude = 0;
    let count = 0;

    for (const day of forecast.data) {
      const impact = this.calculateCurrentImpact(day, correlations);
      totalMagnitude += impact.magnitude;
      count++;
    }

    const avgMagnitude = count > 0 ? totalMagnitude / count : 0;
    const confidence = forecast.confidence;

    return { magnitude: avgMagnitude, confidence };
  }
}
