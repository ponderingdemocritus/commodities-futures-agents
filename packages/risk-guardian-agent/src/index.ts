import { createAgent } from '@lucid-agents/core';
import { createAgentApp } from '@lucid-agents/hono';
import { http } from '@lucid-agents/http';
import { payments, paymentsFromEnv } from '@lucid-agents/payments';
import {
  PositionSizingInputSchema,
  VolatilityAdjustmentInputSchema,
  StopLossPlacementInputSchema,
  RiskRewardValidationInputSchema,
  PositionMonitoringInputSchema,
} from './types';
import {
  calculatePositionSize,
  adjustForVolatility,
  calculateStopLoss,
  validateRiskReward,
  monitorPositions,
} from './calculations';
import { z } from 'zod';

/**
 * Risk Guardian Agent
 *
 * Automated position sizing and stop-loss management based on account equity,
 * volatility (ATR), and risk/reward ratios. Helps traders avoid overleveraging.
 */
const agent = await createAgent({
  name: process.env.AGENT_NAME ?? 'risk-guardian-agent',
  version: process.env.AGENT_VERSION ?? '1.0.0',
  description: process.env.AGENT_DESCRIPTION ?? 'Automated position sizing and stop-loss management for commodities futures trading',
})
  .use(http())
  .use(payments({ config: paymentsFromEnv() }))
  .build();

const { app, addEntrypoint } = await createAgentApp(agent);

/**
 * Calculate recommended position size based on account equity and risk parameters
 */
addEntrypoint({
  key: 'calculate-position-size',
  description: 'Calculate recommended position size using 1-2% risk management principles',
  input: PositionSizingInputSchema,
  handler: async (ctx: any) => {
    const input = ctx.input as z.infer<typeof PositionSizingInputSchema>;
    const result = calculatePositionSize(input);
    return { output: result };
  },
});

/**
 * Adjust risk percentage based on current volatility (ATR)
 */
addEntrypoint({
  key: 'adjust-for-volatility',
  description: 'Adjust position sizing based on current market volatility using ATR',
  input: VolatilityAdjustmentInputSchema,
  handler: async (ctx: any) => {
    const input = ctx.input as z.infer<typeof VolatilityAdjustmentInputSchema>;
    const result = adjustForVolatility(input);
    return { output: result };
  },
});

/**
 * Calculate optimal stop-loss placement using technical levels and ATR
 */
addEntrypoint({
  key: 'calculate-stop-loss',
  description: 'Calculate dynamic stop-loss placement using technical levels and ATR',
  input: StopLossPlacementInputSchema,
  handler: async (ctx: any) => {
    const input = ctx.input as z.infer<typeof StopLossPlacementInputSchema>;
    const result = calculateStopLoss(input);
    return { output: result };
  },
});

/**
 * Validate risk/reward ratio meets minimum requirements
 */
addEntrypoint({
  key: 'validate-risk-reward',
  description: 'Validate that trade setup meets minimum risk/reward ratio requirements (default 2:1)',
  input: RiskRewardValidationInputSchema,
  handler: async (ctx: any) => {
    const input = ctx.input as z.infer<typeof RiskRewardValidationInputSchema>;
    const result = validateRiskReward(input);
    return { output: result };
  },
});

/**
 * Monitor open positions and generate alerts
 */
addEntrypoint({
  key: 'monitor-positions',
  description: 'Real-time monitoring of open positions with alerts for stops, targets, and risk limits',
  input: PositionMonitoringInputSchema,
  handler: async (ctx: any) => {
    const input = ctx.input as z.infer<typeof PositionMonitoringInputSchema>;
    const result = monitorPositions(input);
    return { output: result };
  },
});

export { app };

// Export types and functions for external use
export type * from './types';
export * from './calculations';
