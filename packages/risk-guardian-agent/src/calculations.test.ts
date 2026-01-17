import { describe, it, expect } from 'bun:test';
import {
  calculatePositionSize,
  adjustForVolatility,
  calculateStopLoss,
  validateRiskReward,
  monitorPositions,
} from './calculations';
import type {
  PositionSizingInput,
  VolatilityAdjustmentInput,
  StopLossPlacementInput,
  RiskRewardValidationInput,
  PositionMonitoringInput,
} from './types';

describe('Position Sizing', () => {
  it('should calculate correct position size for 1% risk', () => {
    const input: PositionSizingInput = {
      accountEquity: 100000,
      riskPercentage: 1,
      entryPrice: 50,
      stopLossPrice: 48,
      contractSize: 1,
    };

    const result = calculatePositionSize(input);

    // Risk amount = 100000 * 0.01 = 1000
    // Stop loss distance = 50 - 48 = 2
    // Risk per contract = 2 * 1 = 2
    // Recommended contracts = 1000 / 2 = 500
    expect(result.recommendedContracts).toBe(500);
    expect(result.riskAmount).toBe(1000);
    expect(result.stopLossDistance).toBe(2);
  });

  it('should calculate correct position size for 2% risk', () => {
    const input: PositionSizingInput = {
      accountEquity: 50000,
      riskPercentage: 2,
      entryPrice: 100,
      stopLossPrice: 95,
      contractSize: 1,
    };

    const result = calculatePositionSize(input);

    // Risk amount = 50000 * 0.02 = 1000
    // Stop loss distance = 100 - 95 = 5
    // Risk per contract = 5 * 1 = 5
    // Recommended contracts = 1000 / 5 = 200
    expect(result.recommendedContracts).toBe(200);
    expect(result.riskAmount).toBe(1000);
    expect(result.riskPercentage).toBe(2);
  });

  it('should handle contract size multiplier correctly', () => {
    const input: PositionSizingInput = {
      accountEquity: 100000,
      riskPercentage: 1,
      entryPrice: 1000,
      stopLossPrice: 990,
      contractSize: 50, // Each contract controls 50 units
    };

    const result = calculatePositionSize(input);

    // Risk amount = 100000 * 0.01 = 1000
    // Stop loss distance = 1000 - 990 = 10
    // Risk per contract = 10 * 50 = 500
    // Recommended contracts = 1000 / 500 = 2
    expect(result.recommendedContracts).toBe(2);
    expect(result.riskAmount).toBe(1000);
  });

  it('should generate warning when position size is 0', () => {
    const input: PositionSizingInput = {
      accountEquity: 10000,
      riskPercentage: 0.5,
      entryPrice: 1000,
      stopLossPrice: 900,
      contractSize: 1,
    };

    const result = calculatePositionSize(input);

    // Risk amount = 10000 * 0.005 = 50
    // Stop loss distance = 100
    // Risk per contract = 100
    // Recommended contracts = 50 / 100 = 0.5 -> floor to 0
    expect(result.recommendedContracts).toBe(0);
    expect(result.warnings).toBeDefined();
    expect(result.warnings?.length).toBeGreaterThan(0);
  });

  it('should work with short positions (stop loss above entry)', () => {
    const input: PositionSizingInput = {
      accountEquity: 100000,
      riskPercentage: 1.5,
      entryPrice: 100,
      stopLossPrice: 105,
      contractSize: 1,
    };

    const result = calculatePositionSize(input);

    // Risk amount = 100000 * 0.015 = 1500
    // Stop loss distance = |100 - 105| = 5
    // Risk per contract = 5 * 1 = 5
    // Recommended contracts = 1500 / 5 = 300
    expect(result.recommendedContracts).toBe(300);
    expect(result.stopLossDistance).toBe(5);
  });

  it('should throw error when stop loss distance is zero', () => {
    const input: PositionSizingInput = {
      accountEquity: 100000,
      riskPercentage: 1,
      entryPrice: 100,
      stopLossPrice: 100,
      contractSize: 1,
    };

    expect(() => calculatePositionSize(input)).toThrow('Stop loss distance cannot be zero');
  });
});

describe('Volatility Adjustment', () => {
  it('should maintain risk in normal volatility', () => {
    const input: VolatilityAdjustmentInput = {
      accountEquity: 100000,
      baseRiskPercentage: 1.5,
      currentATR: 2.0,
      historicalATRAverage: 2.0,
      minRiskPercentage: 0.5,
      maxRiskPercentage: 2.5,
    };

    const result = adjustForVolatility(input);

    expect(result.volatilityRatio).toBe(1.0);
    expect(result.volatilityState).toBe('normal');
    expect(result.adjustedRiskPercentage).toBe(1.5);
  });

  it('should reduce risk in high volatility', () => {
    const input: VolatilityAdjustmentInput = {
      accountEquity: 100000,
      baseRiskPercentage: 2.0,
      currentATR: 3.0,
      historicalATRAverage: 2.0,
      minRiskPercentage: 0.5,
      maxRiskPercentage: 3.0,
    };

    const result = adjustForVolatility(input);

    expect(result.volatilityRatio).toBe(1.5);
    expect(result.volatilityState).toBe('high');
    expect(result.adjustedRiskPercentage).toBe(1.4); // 2.0 * 0.7
  });

  it('should significantly reduce risk in extreme volatility', () => {
    const input: VolatilityAdjustmentInput = {
      accountEquity: 100000,
      baseRiskPercentage: 2.0,
      currentATR: 5.0,
      historicalATRAverage: 2.0,
      minRiskPercentage: 0.5,
      maxRiskPercentage: 3.0,
    };

    const result = adjustForVolatility(input);

    expect(result.volatilityRatio).toBe(2.5);
    expect(result.volatilityState).toBe('extreme');
    expect(result.adjustedRiskPercentage).toBe(1.0); // 2.0 * 0.5
  });

  it('should increase risk slightly in low volatility', () => {
    const input: VolatilityAdjustmentInput = {
      accountEquity: 100000,
      baseRiskPercentage: 1.0,
      currentATR: 1.0,
      historicalATRAverage: 2.0,
      minRiskPercentage: 0.5,
      maxRiskPercentage: 2.0,
    };

    const result = adjustForVolatility(input);

    expect(result.volatilityRatio).toBe(0.5);
    expect(result.volatilityState).toBe('low');
    expect(result.adjustedRiskPercentage).toBe(1.2); // 1.0 * 1.2
  });

  it('should respect minimum risk percentage', () => {
    const input: VolatilityAdjustmentInput = {
      accountEquity: 100000,
      baseRiskPercentage: 1.0,
      currentATR: 10.0,
      historicalATRAverage: 2.0,
      minRiskPercentage: 0.8,
      maxRiskPercentage: 2.0,
    };

    const result = adjustForVolatility(input);

    // 1.0 * 0.5 = 0.5, but min is 0.8
    expect(result.adjustedRiskPercentage).toBe(0.8);
  });

  it('should respect maximum risk percentage', () => {
    const input: VolatilityAdjustmentInput = {
      accountEquity: 100000,
      baseRiskPercentage: 2.0,
      currentATR: 1.0,
      historicalATRAverage: 2.0,
      minRiskPercentage: 0.5,
      maxRiskPercentage: 2.0,
    };

    const result = adjustForVolatility(input);

    // 2.0 * 1.2 = 2.4, but max is 2.0
    expect(result.adjustedRiskPercentage).toBe(2.0);
  });
});

describe('Stop Loss Placement', () => {
  it('should use ATR-based stop for long position without technical level', () => {
    const input: StopLossPlacementInput = {
      entryPrice: 100,
      direction: 'long',
      atr: 2.0,
      atrMultiplier: 2,
      buffer: 0.01,
    };

    const result = calculateStopLoss(input);

    // Stop distance = 2.0 * 2 = 4.0
    // Stop price = 100 - 4 = 96
    expect(result.recommendedStopLoss).toBe(96);
    expect(result.stopLossDistance).toBe(4);
    expect(result.method).toBe('ATR-based');
  });

  it('should use technical support for long position when closer than ATR', () => {
    const input: StopLossPlacementInput = {
      entryPrice: 100,
      direction: 'long',
      supportLevel: 98,
      atr: 5.0,
      atrMultiplier: 2,
      buffer: 0.01,
    };

    const result = calculateStopLoss(input);

    // Technical stop = 98 * 0.99 = 97.02
    // ATR stop = 100 - 10 = 90
    // Use technical (closer)
    expect(result.recommendedStopLoss).toBe(97.02);
    expect(result.method).toBe('Technical Support with Buffer');
  });

  it('should use ATR stop when technical level is too far', () => {
    const input: StopLossPlacementInput = {
      entryPrice: 100,
      direction: 'long',
      supportLevel: 85,
      atr: 2.0,
      atrMultiplier: 2,
      buffer: 0.01,
    };

    const result = calculateStopLoss(input);

    // Technical stop = 85 * 0.99 = 84.15
    // ATR stop = 100 - 4 = 96
    // Use ATR (closer)
    expect(result.recommendedStopLoss).toBe(96);
    expect(result.method).toBe('ATR-based');
  });

  it('should use technical resistance for short position', () => {
    const input: StopLossPlacementInput = {
      entryPrice: 100,
      direction: 'short',
      resistanceLevel: 102,
      atr: 5.0,
      atrMultiplier: 2,
      buffer: 0.01,
    };

    const result = calculateStopLoss(input);

    // Technical stop = 102 * 1.01 = 103.02
    // ATR stop = 100 + 10 = 110
    // Use technical (closer)
    expect(result.recommendedStopLoss).toBe(103.02);
    expect(result.method).toBe('Technical Resistance with Buffer');
  });

  it('should calculate correct stop loss percentage', () => {
    const input: StopLossPlacementInput = {
      entryPrice: 100,
      direction: 'long',
      atr: 3.0,
      atrMultiplier: 2,
      buffer: 0.01,
    };

    const result = calculateStopLoss(input);

    // Stop = 100 - 6 = 94
    // Distance = 6
    // Percentage = 6/100 * 100 = 6%
    expect(result.stopLossPercentage).toBe(6);
  });
});

describe('Risk/Reward Validation', () => {
  it('should validate acceptable risk/reward ratio for long position', () => {
    const input: RiskRewardValidationInput = {
      entryPrice: 100,
      stopLossPrice: 95,
      targetPrice: 110,
      direction: 'long',
      minimumRatio: 2,
    };

    const result = validateRiskReward(input);

    // Risk = 100 - 95 = 5
    // Reward = 110 - 100 = 10
    // Ratio = 10/5 = 2:1
    expect(result.riskAmount).toBe(5);
    expect(result.rewardAmount).toBe(10);
    expect(result.riskRewardRatio).toBe(2);
    expect(result.isValid).toBe(true);
  });

  it('should validate excellent risk/reward ratio', () => {
    const input: RiskRewardValidationInput = {
      entryPrice: 100,
      stopLossPrice: 95,
      targetPrice: 115,
      direction: 'long',
      minimumRatio: 2,
    };

    const result = validateRiskReward(input);

    // Risk = 5, Reward = 15, Ratio = 3:1
    expect(result.riskRewardRatio).toBe(3);
    expect(result.isValid).toBe(true);
    expect(result.recommendation).toContain('Excellent');
  });

  it('should reject poor risk/reward ratio', () => {
    const input: RiskRewardValidationInput = {
      entryPrice: 100,
      stopLossPrice: 95,
      targetPrice: 105,
      direction: 'long',
      minimumRatio: 2,
    };

    const result = validateRiskReward(input);

    // Risk = 5, Reward = 5, Ratio = 1:1
    expect(result.riskRewardRatio).toBe(1);
    expect(result.isValid).toBe(false);
    expect(result.recommendation).toContain('does NOT meet');
  });

  it('should validate short position risk/reward', () => {
    const input: RiskRewardValidationInput = {
      entryPrice: 100,
      stopLossPrice: 105,
      targetPrice: 90,
      direction: 'short',
      minimumRatio: 2,
    };

    const result = validateRiskReward(input);

    // Risk = 105 - 100 = 5
    // Reward = 100 - 90 = 10
    // Ratio = 10/5 = 2:1
    expect(result.riskAmount).toBe(5);
    expect(result.rewardAmount).toBe(10);
    expect(result.riskRewardRatio).toBe(2);
    expect(result.isValid).toBe(true);
  });

  it('should throw error for invalid stop loss on long position', () => {
    const input: RiskRewardValidationInput = {
      entryPrice: 100,
      stopLossPrice: 105, // Stop above entry for long = invalid
      targetPrice: 110,
      direction: 'long',
      minimumRatio: 2,
    };

    expect(() => validateRiskReward(input)).toThrow('Invalid stop loss');
  });

  it('should throw error for invalid target on long position', () => {
    const input: RiskRewardValidationInput = {
      entryPrice: 100,
      stopLossPrice: 95,
      targetPrice: 95, // Target below entry for long = invalid
      direction: 'long',
      minimumRatio: 2,
    };

    expect(() => validateRiskReward(input)).toThrow('Invalid target');
  });
});

describe('Position Monitoring', () => {
  it('should monitor positions with no alerts in normal conditions', () => {
    const input: PositionMonitoringInput = {
      accountEquity: 100000,
      maxDrawdownPercentage: 10,
      positions: [
        {
          id: 'pos1',
          symbol: 'CL',
          direction: 'long',
          entryPrice: 80,
          currentPrice: 82,
          quantity: 10,
          stopLossPrice: 78,
          contractSize: 1000,
        },
      ],
    };

    const result = monitorPositions(input);

    expect(result.totalPositions).toBe(1);
    // Exposure = 10 * 82 * 1000 = 820000
    expect(result.totalExposure).toBe(820000);
    // P&L = (82 - 80) * 10 * 1000 = 20000
    expect(result.totalUnrealizedPnL).toBe(20000);
    expect(result.currentDrawdown).toBe(0); // Positive P&L, no drawdown
    expect(result.alerts.length).toBe(0);
  });

  it('should generate critical alert when stop loss is hit', () => {
    const input: PositionMonitoringInput = {
      accountEquity: 100000,
      maxDrawdownPercentage: 10,
      positions: [
        {
          id: 'pos1',
          symbol: 'CL',
          direction: 'long',
          entryPrice: 80,
          currentPrice: 77, // Below stop loss
          quantity: 10,
          stopLossPrice: 78,
          contractSize: 1000,
        },
      ],
    };

    const result = monitorPositions(input);

    const criticalAlerts = result.alerts.filter(a => a.severity === 'critical');
    expect(criticalAlerts.length).toBe(1);
    expect(criticalAlerts[0].message).toContain('STOP LOSS HIT');
  });

  it('should generate info alert when target is reached', () => {
    const input: PositionMonitoringInput = {
      accountEquity: 100000,
      maxDrawdownPercentage: 10,
      positions: [
        {
          id: 'pos1',
          symbol: 'CL',
          direction: 'long',
          entryPrice: 80,
          currentPrice: 85,
          quantity: 10,
          stopLossPrice: 78,
          targetPrice: 85,
          contractSize: 1000,
        },
      ],
    };

    const result = monitorPositions(input);

    const infoAlerts = result.alerts.filter(a => a.severity === 'info');
    expect(infoAlerts.length).toBe(1);
    expect(infoAlerts[0].message).toContain('TARGET REACHED');
  });

  it('should calculate drawdown correctly with losing positions', () => {
    const input: PositionMonitoringInput = {
      accountEquity: 100000,
      maxDrawdownPercentage: 10,
      positions: [
        {
          id: 'pos1',
          symbol: 'CL',
          direction: 'long',
          entryPrice: 80,
          currentPrice: 75,
          quantity: 10,
          stopLossPrice: 78,
          contractSize: 1000,
        },
      ],
    };

    const result = monitorPositions(input);

    // P&L = (75 - 80) * 10 * 1000 = -50000
    expect(result.totalUnrealizedPnL).toBe(-50000);
    // Drawdown = 50000 / 100000 * 100 = 50%
    expect(result.currentDrawdown).toBe(50);
  });

  it('should warn when approaching stop loss', () => {
    const input: PositionMonitoringInput = {
      accountEquity: 100000,
      maxDrawdownPercentage: 10,
      positions: [
        {
          id: 'pos1',
          symbol: 'CL',
          direction: 'long',
          entryPrice: 80,
          currentPrice: 78.3, // Very close to stop at 78
          quantity: 10,
          stopLossPrice: 78,
          contractSize: 1000,
        },
      ],
    };

    const result = monitorPositions(input);

    // Distance to stop = 78.3 - 78 = 0.3
    // Original distance = 80 - 78 = 2
    // Percent = 0.3/2 * 100 = 15% (within 20%)
    const warningAlerts = result.alerts.filter(a => a.severity === 'warning' && a.message.includes('within 20%'));
    expect(warningAlerts.length).toBe(1);
  });

  it('should handle short positions correctly', () => {
    const input: PositionMonitoringInput = {
      accountEquity: 100000,
      maxDrawdownPercentage: 10,
      positions: [
        {
          id: 'pos1',
          symbol: 'CL',
          direction: 'short',
          entryPrice: 80,
          currentPrice: 75, // Profitable for short
          quantity: 10,
          stopLossPrice: 82,
          contractSize: 1000,
        },
      ],
    };

    const result = monitorPositions(input);

    // P&L = (80 - 75) * 10 * 1000 = 50000
    expect(result.totalUnrealizedPnL).toBe(50000);
    expect(result.currentDrawdown).toBe(0);
  });

  it('should recommend position closure when drawdown exceeds limit', () => {
    const input: PositionMonitoringInput = {
      accountEquity: 100000,
      maxDrawdownPercentage: 10,
      positions: [
        {
          id: 'pos1',
          symbol: 'CL',
          direction: 'long',
          entryPrice: 80,
          currentPrice: 70,
          quantity: 10,
          stopLossPrice: 75,
          contractSize: 1000,
        },
      ],
    };

    const result = monitorPositions(input);

    // Drawdown = 100000 / 100000 = 100% (way over 10% limit)
    expect(result.currentDrawdown).toBeGreaterThan(10);
    expect(result.recommendations.some(r => r.includes('CRITICAL'))).toBe(true);
    expect(result.recommendations.some(r => r.includes('closing positions'))).toBe(true);
  });

  it('should handle multiple positions', () => {
    const input: PositionMonitoringInput = {
      accountEquity: 100000,
      maxDrawdownPercentage: 10,
      positions: [
        {
          id: 'pos1',
          symbol: 'CL',
          direction: 'long',
          entryPrice: 80,
          currentPrice: 82,
          quantity: 10,
          stopLossPrice: 78,
          contractSize: 1000,
        },
        {
          id: 'pos2',
          symbol: 'GC',
          direction: 'short',
          entryPrice: 2000,
          currentPrice: 1980,
          quantity: 5,
          stopLossPrice: 2020,
          contractSize: 100,
        },
      ],
    };

    const result = monitorPositions(input);

    expect(result.totalPositions).toBe(2);
    // Exposure = (10 * 82 * 1000) + (5 * 1980 * 100) = 820000 + 990000 = 1810000
    expect(result.totalExposure).toBe(1810000);
    // P&L = ((82-80) * 10 * 1000) + ((2000-1980) * 5 * 100) = 20000 + 10000 = 30000
    expect(result.totalUnrealizedPnL).toBe(30000);
  });
});
