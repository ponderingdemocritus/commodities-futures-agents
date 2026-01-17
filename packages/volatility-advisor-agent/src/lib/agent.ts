import { z } from "zod";
import { createAgentApp } from "@lucid-agents/hono";
import { createAgent } from "@lucid-agents/core";
import { http } from "@lucid-agents/http";
import { payments, paymentsFromEnv } from "@lucid-agents/payments";

import {
  calculateATR,
  calculateHistoricalATR,
  detectVolatilityRegime,
  calculatePositionAdjustment,
  calculatePositionSize,
  detectVolatilitySpike,
  analyzeHistoricalVolatility,
  type PriceBar,
} from "./volatility";

// Create the agent
const agent = await createAgent({
  name: process.env.AGENT_NAME ?? "volatility-advisor",
  version: process.env.AGENT_VERSION ?? "0.1.0",
  description:
    process.env.AGENT_DESCRIPTION ??
    "Real-time volatility tracking with ATR-based position sizing recommendations",
})
  .use(http())
  .use(payments({ config: paymentsFromEnv() }))
  .build();

const { app, addEntrypoint } = await createAgentApp(agent);

// Schema definitions
const priceBarSchema = z.object({
  high: z.number().positive("High price must be positive"),
  low: z.number().positive("Low price must be positive"),
  close: z.number().positive("Close price must be positive"),
});

const calculateATRSchema = z.object({
  prices: z
    .array(priceBarSchema)
    .min(2, "Need at least 2 price bars")
    .refine((prices) => prices.every((p) => p.high >= p.low), {
      message: "High must be greater than or equal to low for all price bars",
    }),
  period: z.number().int().positive().default(14),
});

addEntrypoint({
  key: "calculate-atr",
  description: "Calculate Average True Range (ATR) for a price series",
  input: calculateATRSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof calculateATRSchema>;

    try {
      const { atr, trueRanges } = calculateATR(input.prices, input.period);

      return {
        output: {
          atr: Number(atr.toFixed(4)),
          period: input.period,
          dataPoints: input.prices.length,
          latestTrueRange: Number(trueRanges[trueRanges.length - 1].toFixed(4)),
          avgTrueRange: Number((trueRanges.reduce((a, b) => a + b, 0) / trueRanges.length).toFixed(4)),
        },
      };
    } catch (error) {
      throw new Error(
        `Failed to calculate ATR: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  },
});

const positionSizingSchema = z.object({
  accountSize: z.number().positive("Account size must be positive"),
  riskPercent: z.number().positive().max(100, "Risk percent must be between 0 and 100"),
  currentAtr: z.number().positive("Current ATR must be positive"),
  baseAtr: z.number().positive("Base ATR must be positive"),
  entryPrice: z.number().positive("Entry price must be positive"),
  contractMultiplier: z.number().positive().default(1),
});

addEntrypoint({
  key: "position-sizing",
  description: "Get volatility-adjusted position size recommendation",
  input: positionSizingSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof positionSizingSchema>;

    try {
      // Calculate base position size
      const basePosition = calculatePositionSize(
        input.accountSize,
        input.riskPercent,
        input.baseAtr,
        input.entryPrice,
        input.contractMultiplier
      );

      // Calculate adjustment factor based on ATR change
      const adjustmentFactor = calculatePositionAdjustment(input.currentAtr, input.baseAtr);

      // Adjusted position size
      const recommendedPosition = Math.floor(basePosition.positionSize * adjustmentFactor);

      // Generate reasoning
      const atrChange = ((input.currentAtr - input.baseAtr) / input.baseAtr) * 100;
      const positionChange = ((adjustmentFactor - 1) * 100);

      let reasoning: string;
      if (Math.abs(atrChange) < 5) {
        reasoning = `ATR stable (${atrChange.toFixed(1)}% change). Normal position sizing appropriate.`;
      } else if (atrChange > 0) {
        reasoning = `ATR increased ${atrChange.toFixed(1)}%, reducing position size by ${Math.abs(positionChange).toFixed(1)}% to maintain consistent risk.`;
      } else {
        reasoning = `ATR decreased ${Math.abs(atrChange).toFixed(1)}%, increasing position size by ${positionChange.toFixed(1)}% while maintaining risk limits.`;
      }

      return {
        output: {
          recommendedPosition,
          basePosition: basePosition.positionSize,
          adjustmentFactor: Number(adjustmentFactor.toFixed(4)),
          riskAmount: basePosition.riskAmount,
          stopDistance: Number(basePosition.stopDistance.toFixed(4)),
          atrChangePercent: Number(atrChange.toFixed(2)),
          reasoning,
        },
      };
    } catch (error) {
      throw new Error(
        `Failed to calculate position sizing: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  },
});

const detectRegimeSchema = z.object({
  currentAtr: z.number().positive("Current ATR must be positive"),
  historicalAtr: z.array(z.number().positive()).min(10, "Need at least 10 historical ATR values"),
});

addEntrypoint({
  key: "detect-regime",
  description: "Detect current market volatility regime (low/medium/high)",
  input: detectRegimeSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof detectRegimeSchema>;

    try {
      const { regime, percentile } = detectVolatilityRegime(
        input.currentAtr,
        input.historicalAtr
      );

      // Generate recommendation based on regime
      let recommendation: string;
      let positionSizeGuidance: string;

      switch (regime) {
        case 'low':
          recommendation = 'Low volatility environment. Consider normal or slightly larger position sizes.';
          positionSizeGuidance = 'Can use 100-120% of normal position size';
          break;
        case 'medium':
          recommendation = 'Medium volatility environment. Normal position sizing appropriate.';
          positionSizeGuidance = 'Use standard position sizing (100%)';
          break;
        case 'high':
          recommendation = 'High volatility environment. Reduce position sizes to manage risk.';
          positionSizeGuidance = 'Consider 50-80% of normal position size';
          break;
      }

      return {
        output: {
          regime,
          percentile: Number(percentile.toFixed(2)),
          currentAtr: input.currentAtr,
          avgHistoricalAtr: Number(
            (input.historicalAtr.reduce((a, b) => a + b, 0) / input.historicalAtr.length).toFixed(4)
          ),
          recommendation,
          positionSizeGuidance,
        },
      };
    } catch (error) {
      throw new Error(
        `Failed to detect regime: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  },
});

const volatilitySpikeSchema = z.object({
  currentAtr: z.number().positive("Current ATR must be positive"),
  previousAtr: z.number().positive("Previous ATR must be positive"),
  spikeThreshold: z.number().positive().default(1.5),
});

addEntrypoint({
  key: "check-volatility-spike",
  description: "Detect sudden volatility spikes and generate alerts",
  input: volatilitySpikeSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof volatilitySpikeSchema>;

    try {
      const { isSpike, changeFactor, changePercent } = detectVolatilitySpike(
        input.currentAtr,
        input.previousAtr,
        input.spikeThreshold
      );

      let alert: string | null = null;
      let severity: 'none' | 'warning' | 'critical' = 'none';

      if (isSpike) {
        const positionAdjustment = (1 / changeFactor) * 100;

        if (changeFactor >= 2.0) {
          severity = 'critical';
          alert = `CRITICAL VOLATILITY SPIKE: ATR increased ${changePercent.toFixed(1)}% (${changeFactor.toFixed(2)}x). IMMEDIATELY reduce positions to ${positionAdjustment.toFixed(0)}% of current size.`;
        } else if (changeFactor >= input.spikeThreshold) {
          severity = 'warning';
          alert = `VOLATILITY SPIKE DETECTED: ATR increased ${changePercent.toFixed(1)}% (${changeFactor.toFixed(2)}x). Consider reducing positions to ${positionAdjustment.toFixed(0)}% of current size.`;
        }
      }

      return {
        output: {
          isSpike,
          severity,
          changeFactor: Number(changeFactor.toFixed(4)),
          changePercent: Number(changePercent.toFixed(2)),
          currentAtr: input.currentAtr,
          previousAtr: input.previousAtr,
          alert,
          recommendedPositionAdjustment: isSpike ? Number((100 / changeFactor).toFixed(2)) : 100,
        },
      };
    } catch (error) {
      throw new Error(
        `Failed to check volatility spike: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  },
});

const historicalAnalysisSchema = z.object({
  prices: z
    .array(priceBarSchema)
    .min(20, "Need at least 20 price bars for meaningful historical analysis")
    .refine((prices) => prices.every((p) => p.high >= p.low), {
      message: "High must be greater than or equal to low for all price bars",
    }),
  period: z.number().int().positive().default(14),
});

addEntrypoint({
  key: "historical-analysis",
  description: "Analyze historical volatility patterns and trends",
  input: historicalAnalysisSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof historicalAnalysisSchema>;

    try {
      // Calculate historical ATR values
      const atrValues = calculateHistoricalATR(input.prices, input.period);

      if (atrValues.length === 0) {
        throw new Error('Not enough data to calculate historical ATR');
      }

      // Analyze the ATR values
      const analysis = analyzeHistoricalVolatility(atrValues);

      // Count regime changes
      let regimeChanges = 0;
      for (let i = 1; i < atrValues.length; i++) {
        const prevRegime = detectVolatilityRegime(atrValues[i - 1], atrValues).regime;
        const currRegime = detectVolatilityRegime(atrValues[i], atrValues).regime;
        if (prevRegime !== currRegime) {
          regimeChanges++;
        }
      }

      // Current vs historical comparison
      const currentAtr = atrValues[atrValues.length - 1];
      const percentileRank = calculatePercentile(currentAtr, atrValues);

      // Generate insights
      const insights: string[] = [];

      if (analysis.trend === 'increasing') {
        insights.push('Volatility is trending higher. Consider reducing position sizes gradually.');
      } else if (analysis.trend === 'decreasing') {
        insights.push('Volatility is trending lower. May be opportunity to increase position sizes.');
      } else {
        insights.push('Volatility is relatively stable. Maintain current position sizing strategy.');
      }

      if (currentAtr > analysis.avgATR * 1.5) {
        insights.push('Current volatility is significantly above average. Exercise extra caution.');
      } else if (currentAtr < analysis.avgATR * 0.7) {
        insights.push('Current volatility is below average. Market conditions are relatively calm.');
      }

      const volatilityRange = analysis.maxATR - analysis.minATR;
      const rangePercentage = (volatilityRange / analysis.avgATR) * 100;

      if (rangePercentage > 100) {
        insights.push('Wide volatility range observed. Market conditions have been highly variable.');
      }

      return {
        output: {
          avgAtr: Number(analysis.avgATR.toFixed(4)),
          minAtr: Number(analysis.minATR.toFixed(4)),
          maxAtr: Number(analysis.maxATR.toFixed(4)),
          currentAtr: Number(currentAtr.toFixed(4)),
          stdDev: Number(analysis.stdDev.toFixed(4)),
          volatilityTrend: analysis.trend,
          regimeChanges,
          percentileRank: Number(percentileRank.toFixed(2)),
          dataPoints: atrValues.length,
          insights,
        },
      };
    } catch (error) {
      throw new Error(
        `Failed to analyze historical volatility: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  },
});

// Helper function for percentile calculation (used in historical analysis)
function calculatePercentile(value: number, dataset: number[]): number {
  const sorted = [...dataset].sort((a, b) => a - b);
  const belowCount = sorted.filter(v => v < value).length;
  return (belowCount / sorted.length) * 100;
}

export { app };
