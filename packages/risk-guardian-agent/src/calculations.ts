import type {
  PositionSizingInput,
  PositionSizingOutput,
  VolatilityAdjustmentInput,
  VolatilityAdjustmentOutput,
  StopLossPlacementInput,
  StopLossPlacementOutput,
  RiskRewardValidationInput,
  RiskRewardValidationOutput,
  PositionMonitoringInput,
  PositionMonitoringOutput,
} from './types';

/**
 * Calculate recommended position size based on account equity and risk parameters
 */
export function calculatePositionSize(input: PositionSizingInput): PositionSizingOutput {
  const { accountEquity, riskPercentage, entryPrice, stopLossPrice, contractSize } = input;

  // Calculate risk amount in dollars
  const riskAmount = accountEquity * (riskPercentage / 100);

  // Calculate stop loss distance (absolute value)
  const stopLossDistance = Math.abs(entryPrice - stopLossPrice);

  if (stopLossDistance === 0) {
    throw new Error('Stop loss distance cannot be zero');
  }

  // Calculate dollar risk per contract
  const riskPerContract = stopLossDistance * contractSize;

  // Calculate recommended number of contracts
  const recommendedContracts = Math.floor(riskAmount / riskPerContract);

  // Calculate actual position value and risk
  const positionValue = recommendedContracts * entryPrice * contractSize;
  const actualRiskAmount = recommendedContracts * riskPerContract;
  const actualRiskPercentage = (actualRiskAmount / accountEquity) * 100;

  // Generate warnings
  const warnings: string[] = [];

  if (recommendedContracts === 0) {
    warnings.push('Position size calculation resulted in 0 contracts. Risk amount may be too small or stop loss too wide.');
  }

  if (actualRiskPercentage > 2.5) {
    warnings.push(`Risk percentage (${actualRiskPercentage.toFixed(2)}%) exceeds recommended maximum of 2.5%`);
  }

  if (positionValue > accountEquity * 0.5) {
    warnings.push(`Position value represents ${((positionValue / accountEquity) * 100).toFixed(1)}% of account equity. Consider reducing exposure.`);
  }

  return {
    recommendedContracts,
    riskAmount: actualRiskAmount,
    riskPercentage: actualRiskPercentage,
    stopLossDistance,
    positionValue,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

/**
 * Adjust risk percentage based on current volatility (ATR)
 */
export function adjustForVolatility(input: VolatilityAdjustmentInput): VolatilityAdjustmentOutput {
  const {
    baseRiskPercentage,
    currentATR,
    historicalATRAverage,
    minRiskPercentage,
    maxRiskPercentage,
  } = input;

  // Calculate volatility ratio
  const volatilityRatio = currentATR / historicalATRAverage;

  // Determine volatility state
  let volatilityState: 'low' | 'normal' | 'high' | 'extreme';
  if (volatilityRatio < 0.7) {
    volatilityState = 'low';
  } else if (volatilityRatio <= 1.3) {
    volatilityState = 'normal';
  } else if (volatilityRatio <= 2.0) {
    volatilityState = 'high';
  } else {
    volatilityState = 'extreme';
  }

  // Adjust risk percentage inversely to volatility
  // Higher volatility = lower risk percentage
  let adjustedRiskPercentage: number;

  if (volatilityRatio < 0.7) {
    // Low volatility: can increase risk slightly
    adjustedRiskPercentage = baseRiskPercentage * 1.2;
  } else if (volatilityRatio <= 1.3) {
    // Normal volatility: maintain base risk
    adjustedRiskPercentage = baseRiskPercentage;
  } else if (volatilityRatio <= 2.0) {
    // High volatility: reduce risk
    adjustedRiskPercentage = baseRiskPercentage * 0.7;
  } else {
    // Extreme volatility: significantly reduce risk
    adjustedRiskPercentage = baseRiskPercentage * 0.5;
  }

  // Apply min/max constraints
  adjustedRiskPercentage = Math.max(minRiskPercentage, Math.min(maxRiskPercentage, adjustedRiskPercentage));

  // Generate recommendation
  let recommendation: string;
  switch (volatilityState) {
    case 'low':
      recommendation = `Volatility is ${(volatilityRatio * 100).toFixed(0)}% of historical average. Consider slightly larger position sizes with tighter stops.`;
      break;
    case 'normal':
      recommendation = `Volatility is normal (${(volatilityRatio * 100).toFixed(0)}% of average). Maintain standard position sizing.`;
      break;
    case 'high':
      recommendation = `Volatility is elevated (${(volatilityRatio * 100).toFixed(0)}% of average). Reduce position size by 30% to account for larger price swings.`;
      break;
    case 'extreme':
      recommendation = `Volatility is extreme (${(volatilityRatio * 100).toFixed(0)}% of average). Consider reducing position size by 50% or staying out of the market.`;
      break;
  }

  return {
    adjustedRiskPercentage,
    volatilityRatio,
    volatilityState,
    recommendation,
  };
}

/**
 * Calculate optimal stop-loss placement using technical levels and ATR
 */
export function calculateStopLoss(input: StopLossPlacementInput): StopLossPlacementOutput {
  const { entryPrice, direction, supportLevel, resistanceLevel, atr, atrMultiplier, buffer } = input;

  let recommendedStopLoss: number;
  let method: string;
  let reasoning: string;

  // Calculate ATR-based stop loss
  const atrStopDistance = atr * atrMultiplier;
  const atrBasedStop = direction === 'long'
    ? entryPrice - atrStopDistance
    : entryPrice + atrStopDistance;

  // If technical level is provided, use it with buffer
  if (direction === 'long' && supportLevel !== undefined) {
    const technicalStop = supportLevel * (1 - buffer);

    // Use the closer of technical or ATR-based stop for long positions
    if (technicalStop > atrBasedStop) {
      recommendedStopLoss = technicalStop;
      method = 'Technical Support with Buffer';
      reasoning = `Stop loss placed ${(buffer * 100).toFixed(1)}% below support level at ${supportLevel.toFixed(2)}. This provides a technical basis while allowing room for normal price fluctuation.`;
    } else {
      recommendedStopLoss = atrBasedStop;
      method = 'ATR-based';
      reasoning = `Support level at ${supportLevel.toFixed(2)} is too far from entry. Using ${atrMultiplier}x ATR stop distance (${atrStopDistance.toFixed(2)}) to limit risk.`;
    }
  } else if (direction === 'short' && resistanceLevel !== undefined) {
    const technicalStop = resistanceLevel * (1 + buffer);

    // Use the closer of technical or ATR-based stop for short positions
    if (technicalStop < atrBasedStop) {
      recommendedStopLoss = technicalStop;
      method = 'Technical Resistance with Buffer';
      reasoning = `Stop loss placed ${(buffer * 100).toFixed(1)}% above resistance level at ${resistanceLevel.toFixed(2)}. This provides a technical basis while allowing room for normal price fluctuation.`;
    } else {
      recommendedStopLoss = atrBasedStop;
      method = 'ATR-based';
      reasoning = `Resistance level at ${resistanceLevel.toFixed(2)} is too far from entry. Using ${atrMultiplier}x ATR stop distance (${atrStopDistance.toFixed(2)}) to limit risk.`;
    }
  } else {
    // No technical level provided, use ATR-based stop
    recommendedStopLoss = atrBasedStop;
    method = 'ATR-based';
    reasoning = `Using ${atrMultiplier}x ATR (${atr.toFixed(2)}) for stop distance. This accounts for normal market volatility while protecting capital.`;
  }

  const stopLossDistance = Math.abs(entryPrice - recommendedStopLoss);
  const stopLossPercentage = (stopLossDistance / entryPrice) * 100;

  return {
    recommendedStopLoss,
    stopLossDistance,
    stopLossPercentage,
    method,
    reasoning,
  };
}

/**
 * Validate risk/reward ratio meets minimum requirements
 */
export function validateRiskReward(input: RiskRewardValidationInput): RiskRewardValidationOutput {
  const { entryPrice, stopLossPrice, targetPrice, direction, minimumRatio } = input;

  // Calculate risk and reward amounts
  let riskAmount: number;
  let rewardAmount: number;

  if (direction === 'long') {
    riskAmount = entryPrice - stopLossPrice;
    rewardAmount = targetPrice - entryPrice;
  } else {
    riskAmount = stopLossPrice - entryPrice;
    rewardAmount = entryPrice - targetPrice;
  }

  if (riskAmount <= 0) {
    throw new Error(`Invalid stop loss for ${direction} position. Stop loss must be ${direction === 'long' ? 'below' : 'above'} entry price.`);
  }

  if (rewardAmount <= 0) {
    throw new Error(`Invalid target for ${direction} position. Target must be ${direction === 'long' ? 'above' : 'below'} entry price.`);
  }

  // Calculate risk/reward ratio (reward:risk format)
  const riskRewardRatio = rewardAmount / riskAmount;

  // Validate against minimum
  const isValid = riskRewardRatio >= minimumRatio;

  // Generate recommendation
  let recommendation: string;
  if (isValid) {
    if (riskRewardRatio >= 3) {
      recommendation = `Excellent risk/reward ratio of ${riskRewardRatio.toFixed(2)}:1. This trade setup meets professional standards.`;
    } else if (riskRewardRatio >= 2) {
      recommendation = `Good risk/reward ratio of ${riskRewardRatio.toFixed(2)}:1. This meets the recommended minimum of ${minimumRatio}:1.`;
    } else {
      recommendation = `Acceptable risk/reward ratio of ${riskRewardRatio.toFixed(2)}:1, meeting minimum requirement of ${minimumRatio}:1.`;
    }
  } else {
    recommendation = `Risk/reward ratio of ${riskRewardRatio.toFixed(2)}:1 does NOT meet minimum requirement of ${minimumRatio}:1. Consider adjusting target or stop loss, or skip this trade.`;
  }

  return {
    isValid,
    riskRewardRatio,
    riskAmount,
    rewardAmount,
    recommendation,
  };
}

/**
 * Monitor open positions and generate alerts
 */
export function monitorPositions(input: PositionMonitoringInput): PositionMonitoringOutput {
  const { positions, accountEquity, maxDrawdownPercentage } = input;

  let totalExposure = 0;
  let totalUnrealizedPnL = 0;
  const alerts: Array<{ positionId: string; severity: 'info' | 'warning' | 'critical'; message: string }> = [];

  // Analyze each position
  for (const position of positions) {
    const { id, direction, entryPrice, currentPrice, quantity, stopLossPrice, targetPrice, contractSize } = position;

    // Calculate position value and P&L
    const positionValue = quantity * currentPrice * contractSize;
    totalExposure += positionValue;

    let unrealizedPnL: number;
    if (direction === 'long') {
      unrealizedPnL = (currentPrice - entryPrice) * quantity * contractSize;
    } else {
      unrealizedPnL = (entryPrice - currentPrice) * quantity * contractSize;
    }
    totalUnrealizedPnL += unrealizedPnL;

    // Check if stop loss is hit
    const stopLossHit = direction === 'long'
      ? currentPrice <= stopLossPrice
      : currentPrice >= stopLossPrice;

    if (stopLossHit) {
      alerts.push({
        positionId: id,
        severity: 'critical',
        message: `STOP LOSS HIT for ${position.symbol}. Current price ${currentPrice.toFixed(2)} has reached stop at ${stopLossPrice.toFixed(2)}. Exit immediately.`,
      });
    }

    // Check if target is reached
    if (targetPrice) {
      const targetReached = direction === 'long'
        ? currentPrice >= targetPrice
        : currentPrice <= targetPrice;

      if (targetReached) {
        alerts.push({
          positionId: id,
          severity: 'info',
          message: `TARGET REACHED for ${position.symbol}. Current price ${currentPrice.toFixed(2)} has reached target at ${targetPrice.toFixed(2)}. Consider taking profits.`,
        });
      }
    }

    // Check distance to stop loss
    const distanceToStop = Math.abs(currentPrice - stopLossPrice);
    const stopLossDistance = Math.abs(entryPrice - stopLossPrice);
    const percentToStop = (distanceToStop / stopLossDistance) * 100;

    if (percentToStop < 20 && !stopLossHit) {
      alerts.push({
        positionId: id,
        severity: 'warning',
        message: `${position.symbol} is within 20% of stop loss (${distanceToStop.toFixed(2)} away). Monitor closely.`,
      });
    }

    // Check for large unrealized loss
    const positionRiskPercent = Math.abs(unrealizedPnL / accountEquity) * 100;
    if (unrealizedPnL < 0 && positionRiskPercent > 1) {
      alerts.push({
        positionId: id,
        severity: 'warning',
        message: `${position.symbol} has unrealized loss of $${Math.abs(unrealizedPnL).toFixed(2)} (${positionRiskPercent.toFixed(2)}% of equity).`,
      });
    }
  }

  // Calculate current drawdown
  const currentDrawdown = totalUnrealizedPnL < 0
    ? Math.abs(totalUnrealizedPnL / accountEquity) * 100
    : 0;

  // Generate portfolio-level recommendations
  const recommendations: string[] = [];

  if (currentDrawdown > maxDrawdownPercentage) {
    recommendations.push(`CRITICAL: Current drawdown (${currentDrawdown.toFixed(2)}%) exceeds maximum allowed (${maxDrawdownPercentage}%). Consider closing positions to limit further losses.`);
  } else if (currentDrawdown > maxDrawdownPercentage * 0.7) {
    recommendations.push(`WARNING: Current drawdown (${currentDrawdown.toFixed(2)}%) is approaching maximum limit (${maxDrawdownPercentage}%). Avoid adding new positions.`);
  }

  const exposurePercent = (totalExposure / accountEquity) * 100;
  if (exposurePercent > 80) {
    recommendations.push(`Total exposure (${exposurePercent.toFixed(1)}%) is high. Consider reducing position sizes or closing some positions.`);
  }

  if (positions.length > 5) {
    recommendations.push(`You have ${positions.length} open positions. Consider whether you can effectively monitor all positions.`);
  }

  if (totalUnrealizedPnL > 0 && recommendations.length === 0) {
    recommendations.push(`Portfolio performing well with ${totalUnrealizedPnL.toFixed(2)} unrealized profit. Continue monitoring stop losses.`);
  }

  return {
    totalPositions: positions.length,
    totalExposure,
    totalUnrealizedPnL,
    currentDrawdown,
    alerts,
    recommendations,
  };
}
