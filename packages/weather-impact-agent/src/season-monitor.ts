/**
 * Growing Season Monitor for tracking crop development stages
 */

import type {
  Commodity,
  Region,
  GrowingStage,
  WeatherCondition,
  GrowingSeasonStatus,
} from './types';

interface GrowingSeasonConfig {
  stages: {
    stage: GrowingStage;
    duration: number; // days
    optimalConditions: WeatherCondition[];
  }[];
  startMonth: number; // 1-12
  startDay: number;
}

export class SeasonMonitor {
  private seasonConfigs: Map<string, GrowingSeasonConfig>;

  constructor() {
    this.seasonConfigs = new Map();
    this.initializeSeasonConfigs();
  }

  /**
   * Get current growing season status for a commodity in a region
   */
  getSeasonStatus(
    commodity: Commodity,
    region: Region,
    currentWeather: WeatherCondition[],
    deviation: number
  ): Omit<GrowingSeasonStatus, 'timestamp'> {
    const config = this.getSeasonConfig(commodity, region);
    const currentDate = new Date();
    const { stage, progress } = this.getCurrentStage(
      config,
      currentDate,
      region
    );

    const optimalConditions = this.getOptimalConditions(stage, config);
    const criticalDates = this.getCriticalDates(config, currentDate, region);
    const yieldForecast = this.calculateYieldForecast(
      currentWeather,
      optimalConditions,
      deviation,
      stage
    );

    return {
      commodity,
      region,
      currentStage: stage,
      stageProgress: progress,
      weatherConditions: {
        current: currentWeather,
        optimal: optimalConditions,
        deviation,
      },
      yieldForecast,
      criticalDates,
    };
  }

  // Private helper methods

  private initializeSeasonConfigs(): void {
    // Cocoa (West Africa)
    this.seasonConfigs.set('cocoa-west-africa', {
      stages: [
        { stage: 'flowering', duration: 60, optimalConditions: ['optimal'] },
        { stage: 'fruit-development', duration: 90, optimalConditions: ['optimal'] },
        { stage: 'maturation', duration: 60, optimalConditions: ['optimal'] },
        { stage: 'harvest', duration: 90, optimalConditions: ['normal', 'optimal'] },
        { stage: 'dormant', duration: 65, optimalConditions: ['normal'] },
      ],
      startMonth: 10, // October
      startDay: 1,
    });

    // Wheat (US Wheat Belt)
    this.seasonConfigs.set('wheat-us-wheat-belt', {
      stages: [
        { stage: 'planting', duration: 30, optimalConditions: ['optimal'] },
        { stage: 'germination', duration: 14, optimalConditions: ['optimal'] },
        { stage: 'vegetative', duration: 60, optimalConditions: ['optimal'] },
        { stage: 'flowering', duration: 14, optimalConditions: ['optimal'] },
        { stage: 'maturation', duration: 45, optimalConditions: ['normal', 'optimal'] },
        { stage: 'harvest', duration: 21, optimalConditions: ['normal', 'optimal'] },
        { stage: 'dormant', duration: 181, optimalConditions: ['normal'] },
      ],
      startMonth: 4, // April
      startDay: 1,
    });

    // Corn (US Corn Belt)
    this.seasonConfigs.set('corn-us-corn-belt', {
      stages: [
        { stage: 'planting', duration: 21, optimalConditions: ['optimal'] },
        { stage: 'germination', duration: 10, optimalConditions: ['optimal'] },
        { stage: 'vegetative', duration: 50, optimalConditions: ['optimal'] },
        { stage: 'flowering', duration: 14, optimalConditions: ['optimal'] },
        { stage: 'fruit-development', duration: 35, optimalConditions: ['optimal'] },
        { stage: 'maturation', duration: 30, optimalConditions: ['normal', 'optimal'] },
        { stage: 'harvest', duration: 30, optimalConditions: ['normal', 'optimal'] },
        { stage: 'dormant', duration: 175, optimalConditions: ['normal'] },
      ],
      startMonth: 5, // May
      startDay: 1,
    });

    // Soybeans (US Corn Belt)
    this.seasonConfigs.set('soybeans-us-corn-belt', {
      stages: [
        { stage: 'planting', duration: 21, optimalConditions: ['optimal'] },
        { stage: 'germination', duration: 10, optimalConditions: ['optimal'] },
        { stage: 'vegetative', duration: 45, optimalConditions: ['optimal'] },
        { stage: 'flowering', duration: 21, optimalConditions: ['optimal'] },
        { stage: 'fruit-development', duration: 40, optimalConditions: ['optimal'] },
        { stage: 'maturation', duration: 25, optimalConditions: ['normal', 'optimal'] },
        { stage: 'harvest', duration: 28, optimalConditions: ['normal', 'optimal'] },
        { stage: 'dormant', duration: 175, optimalConditions: ['normal'] },
      ],
      startMonth: 5, // May
      startDay: 15,
    });

    // Coffee (South America)
    this.seasonConfigs.set('coffee-south-america', {
      stages: [
        { stage: 'flowering', duration: 45, optimalConditions: ['optimal'] },
        { stage: 'fruit-development', duration: 120, optimalConditions: ['optimal'] },
        { stage: 'maturation', duration: 60, optimalConditions: ['optimal'] },
        { stage: 'harvest', duration: 90, optimalConditions: ['normal', 'optimal'] },
        { stage: 'dormant', duration: 50, optimalConditions: ['normal'] },
      ],
      startMonth: 9, // September
      startDay: 1,
    });
  }

  private getSeasonConfig(
    commodity: Commodity,
    region: Region
  ): GrowingSeasonConfig {
    const key = `${commodity}-${region}`;
    const config = this.seasonConfigs.get(key);

    if (config) return config;

    // Return a default generic config if specific one not found
    return {
      stages: [
        { stage: 'planting', duration: 30, optimalConditions: ['optimal'] },
        { stage: 'germination', duration: 14, optimalConditions: ['optimal'] },
        { stage: 'vegetative', duration: 60, optimalConditions: ['optimal'] },
        { stage: 'flowering', duration: 21, optimalConditions: ['optimal'] },
        { stage: 'fruit-development', duration: 45, optimalConditions: ['optimal'] },
        { stage: 'maturation', duration: 30, optimalConditions: ['normal', 'optimal'] },
        { stage: 'harvest', duration: 30, optimalConditions: ['normal', 'optimal'] },
        { stage: 'dormant', duration: 135, optimalConditions: ['normal'] },
      ],
      startMonth: 4,
      startDay: 1,
    };
  }

  private getCurrentStage(
    config: GrowingSeasonConfig,
    currentDate: Date,
    region: Region
  ): { stage: GrowingStage; progress: number } {
    const seasonStart = this.getSeasonStart(
      config,
      currentDate.getFullYear(),
      region
    );
    const daysSinceStart = Math.floor(
      (currentDate.getTime() - seasonStart.getTime()) / (1000 * 60 * 60 * 24)
    );

    let accumulatedDays = 0;
    for (const stageConfig of config.stages) {
      if (daysSinceStart < accumulatedDays + stageConfig.duration) {
        const daysIntoStage = daysSinceStart - accumulatedDays;
        const progress = daysIntoStage / stageConfig.duration;
        return { stage: stageConfig.stage, progress };
      }
      accumulatedDays += stageConfig.duration;
    }

    // If past all stages, return last stage (harvest or dormant)
    const lastStage = config.stages[config.stages.length - 1];
    return { stage: lastStage.stage, progress: 1.0 };
  }

  private getSeasonStart(
    config: GrowingSeasonConfig,
    year: number,
    region: Region
  ): Date {
    // Adjust year if season starts later in the year
    const currentDate = new Date();
    const seasonStart = new Date(year, config.startMonth - 1, config.startDay);

    // If we're before the season start this year, use last year
    if (currentDate < seasonStart) {
      return new Date(year - 1, config.startMonth - 1, config.startDay);
    }

    return seasonStart;
  }

  private getOptimalConditions(
    stage: GrowingStage,
    config: GrowingSeasonConfig
  ): WeatherCondition[] {
    const stageConfig = config.stages.find((s) => s.stage === stage);
    return stageConfig?.optimalConditions || ['normal'];
  }

  private getCriticalDates(
    config: GrowingSeasonConfig,
    currentDate: Date,
    region: Region
  ): GrowingSeasonStatus['criticalDates'] {
    const criticalDates: GrowingSeasonStatus['criticalDates'] = [];
    const seasonStart = this.getSeasonStart(
      config,
      currentDate.getFullYear(),
      region
    );

    let accumulatedDays = 0;
    for (const stageConfig of config.stages) {
      const stageStartDate = new Date(seasonStart);
      stageStartDate.setDate(stageStartDate.getDate() + accumulatedDays);

      // Only include future dates
      if (stageStartDate > currentDate) {
        let importance: 'low' | 'medium' | 'high' | 'critical' = 'medium';

        // Critical stages
        if (['flowering', 'harvest'].includes(stageConfig.stage)) {
          importance = 'critical';
        }
        // High importance stages
        else if (['planting', 'fruit-development'].includes(stageConfig.stage)) {
          importance = 'high';
        }

        criticalDates.push({
          date: stageStartDate.toISOString().split('T')[0],
          event: `${stageConfig.stage} begins`,
          importance,
        });
      }

      accumulatedDays += stageConfig.duration;
    }

    // Limit to next 5 critical dates
    return criticalDates.slice(0, 5);
  }

  private calculateYieldForecast(
    currentWeather: WeatherCondition[],
    optimalConditions: WeatherCondition[],
    deviation: number,
    stage: GrowingStage
  ): GrowingSeasonStatus['yieldForecast'] {
    let expectedYield = 100; // Start at 100% of normal
    const factors: string[] = [];

    // Deviation impact (higher deviation = lower yield)
    const deviationImpact = deviation * 30; // Up to 30% impact
    expectedYield -= deviationImpact;

    if (deviation > 0.5) {
      factors.push(`High deviation from optimal conditions (-${deviationImpact.toFixed(1)}%)`);
    }

    // Adverse weather impacts
    if (currentWeather.includes('drought')) {
      expectedYield -= 15;
      factors.push('Drought conditions detected (-15%)');
    }
    if (currentWeather.includes('flooding')) {
      expectedYield -= 20;
      factors.push('Flooding conditions detected (-20%)');
    }
    if (currentWeather.includes('frost')) {
      expectedYield -= 25;
      factors.push('Frost damage risk (-25%)');
    }
    if (currentWeather.includes('heatwave')) {
      expectedYield -= 10;
      factors.push('Heat stress (-10%)');
    }

    // Critical stages are more sensitive
    if (['flowering', 'fruit-development'].includes(stage)) {
      if (deviation > 0.4) {
        expectedYield -= 10;
        factors.push('Critical stage with suboptimal weather (-10%)');
      }
    }

    // Optimal conditions bonus
    if (currentWeather.includes('optimal')) {
      expectedYield += 5;
      factors.push('Optimal conditions (+5%)');
    }

    // Ensure yield stays within reasonable bounds
    expectedYield = Math.max(30, Math.min(110, expectedYield));

    // Calculate confidence based on stage and conditions
    let confidence = 0.6;
    if (['flowering', 'fruit-development', 'maturation'].includes(stage)) {
      confidence = 0.75; // Higher confidence in critical stages
    }
    if (deviation > 0.6) {
      confidence -= 0.15; // Lower confidence with high deviation
    }

    return {
      expected: Math.round(expectedYield),
      confidence: Math.max(0.3, Math.min(0.9, confidence)),
      factors: factors.length > 0 ? factors : ['Normal growing conditions'],
    };
  }
}
