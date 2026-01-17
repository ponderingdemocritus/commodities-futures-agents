import { z } from 'zod';

/**
 * Position sizing calculation input schema
 */
export const PositionSizingInputSchema = z.object({
  accountEquity: z.number().positive().describe('Total account equity in dollars'),
  riskPercentage: z.number().min(0.1).max(5).default(1).describe('Risk percentage per trade (0.1-5%, recommended 1-2%)'),
  entryPrice: z.number().positive().describe('Planned entry price for the position'),
  stopLossPrice: z.number().positive().describe('Stop loss price'),
  contractSize: z.number().positive().default(1).describe('Contract size/multiplier for the instrument'),
  tickSize: z.number().positive().optional().describe('Minimum price increment'),
  tickValue: z.number().positive().optional().describe('Dollar value per tick'),
});

export type PositionSizingInput = z.infer<typeof PositionSizingInputSchema>;

/**
 * ATR-based volatility adjustment input schema
 */
export const VolatilityAdjustmentInputSchema = z.object({
  accountEquity: z.number().positive().describe('Total account equity in dollars'),
  baseRiskPercentage: z.number().min(0.1).max(5).default(1).describe('Base risk percentage per trade'),
  currentATR: z.number().positive().describe('Current Average True Range value'),
  historicalATRAverage: z.number().positive().describe('Historical ATR average (e.g., 20-day average)'),
  minRiskPercentage: z.number().min(0.1).max(2).default(0.5).describe('Minimum risk percentage floor'),
  maxRiskPercentage: z.number().min(1).max(5).default(2).describe('Maximum risk percentage ceiling'),
});

export type VolatilityAdjustmentInput = z.infer<typeof VolatilityAdjustmentInputSchema>;

/**
 * Stop-loss placement input schema
 */
export const StopLossPlacementInputSchema = z.object({
  entryPrice: z.number().positive().describe('Entry price for the position'),
  direction: z.enum(['long', 'short']).describe('Position direction'),
  supportLevel: z.number().positive().optional().describe('Key support level (for long positions)'),
  resistanceLevel: z.number().positive().optional().describe('Key resistance level (for short positions)'),
  atr: z.number().positive().describe('Current ATR value'),
  atrMultiplier: z.number().min(1).max(5).default(2).describe('ATR multiplier for stop distance (typically 1.5-3)'),
  buffer: z.number().min(0).max(0.1).default(0.01).describe('Buffer percentage beyond technical level (0-10%)'),
});

export type StopLossPlacementInput = z.infer<typeof StopLossPlacementInputSchema>;

/**
 * Risk/reward validation input schema
 */
export const RiskRewardValidationInputSchema = z.object({
  entryPrice: z.number().positive().describe('Planned entry price'),
  stopLossPrice: z.number().positive().describe('Stop loss price'),
  targetPrice: z.number().positive().describe('Profit target price'),
  direction: z.enum(['long', 'short']).describe('Position direction'),
  minimumRatio: z.number().min(1).max(5).default(2).describe('Minimum acceptable risk/reward ratio (recommended 2:1)'),
});

export type RiskRewardValidationInput = z.infer<typeof RiskRewardValidationInputSchema>;

/**
 * Position monitoring input schema
 */
export const PositionMonitoringInputSchema = z.object({
  positions: z.array(z.object({
    id: z.string().describe('Unique position identifier'),
    symbol: z.string().describe('Trading symbol'),
    direction: z.enum(['long', 'short']).describe('Position direction'),
    entryPrice: z.number().positive().describe('Entry price'),
    currentPrice: z.number().positive().describe('Current market price'),
    quantity: z.number().positive().describe('Position size'),
    stopLossPrice: z.number().positive().describe('Stop loss price'),
    targetPrice: z.number().positive().optional().describe('Profit target price'),
    contractSize: z.number().positive().default(1).describe('Contract multiplier'),
  })).describe('Array of open positions to monitor'),
  accountEquity: z.number().positive().describe('Current account equity'),
  maxDrawdownPercentage: z.number().min(1).max(50).default(10).describe('Maximum acceptable drawdown percentage'),
});

export type PositionMonitoringInput = z.infer<typeof PositionMonitoringInputSchema>;

/**
 * Output schemas
 */
export const PositionSizingOutputSchema = z.object({
  recommendedContracts: z.number().int().nonnegative().describe('Recommended number of contracts'),
  riskAmount: z.number().nonnegative().describe('Dollar amount at risk'),
  riskPercentage: z.number().nonnegative().describe('Actual risk percentage of equity'),
  stopLossDistance: z.number().positive().describe('Distance from entry to stop loss'),
  positionValue: z.number().positive().describe('Total position value'),
  warnings: z.array(z.string()).optional().describe('Any warnings or concerns'),
});

export type PositionSizingOutput = z.infer<typeof PositionSizingOutputSchema>;

export const VolatilityAdjustmentOutputSchema = z.object({
  adjustedRiskPercentage: z.number().nonnegative().describe('Risk percentage adjusted for current volatility'),
  volatilityRatio: z.number().positive().describe('Current ATR / Historical ATR average'),
  volatilityState: z.enum(['low', 'normal', 'high', 'extreme']).describe('Current volatility state'),
  recommendation: z.string().describe('Recommendation based on volatility'),
});

export type VolatilityAdjustmentOutput = z.infer<typeof VolatilityAdjustmentOutputSchema>;

export const StopLossPlacementOutputSchema = z.object({
  recommendedStopLoss: z.number().positive().describe('Recommended stop loss price'),
  stopLossDistance: z.number().positive().describe('Distance from entry to stop loss'),
  stopLossPercentage: z.number().nonnegative().describe('Stop loss distance as percentage of entry'),
  method: z.string().describe('Method used for stop loss calculation'),
  reasoning: z.string().describe('Explanation of stop loss placement'),
});

export type StopLossPlacementOutput = z.infer<typeof StopLossPlacementOutputSchema>;

export const RiskRewardValidationOutputSchema = z.object({
  isValid: z.boolean().describe('Whether the risk/reward ratio meets minimum requirements'),
  riskRewardRatio: z.number().positive().describe('Calculated risk/reward ratio (reward:risk)'),
  riskAmount: z.number().nonnegative().describe('Potential loss amount'),
  rewardAmount: z.number().nonnegative().describe('Potential profit amount'),
  recommendation: z.string().describe('Recommendation based on risk/reward analysis'),
});

export type RiskRewardValidationOutput = z.infer<typeof RiskRewardValidationOutputSchema>;

export const PositionMonitoringOutputSchema = z.object({
  totalPositions: z.number().int().nonnegative().describe('Total number of positions'),
  totalExposure: z.number().nonnegative().describe('Total dollar exposure across all positions'),
  totalUnrealizedPnL: z.number().describe('Total unrealized profit/loss'),
  currentDrawdown: z.number().nonnegative().describe('Current drawdown percentage'),
  alerts: z.array(z.object({
    positionId: z.string(),
    severity: z.enum(['info', 'warning', 'critical']),
    message: z.string(),
  })).describe('Position alerts and warnings'),
  recommendations: z.array(z.string()).describe('Overall portfolio recommendations'),
});

export type PositionMonitoringOutput = z.infer<typeof PositionMonitoringOutputSchema>;
