import { z } from "zod";
import { createAgentApp } from "@lucid-agents/hono";
import { createAgent } from "@lucid-agents/core";
import { http } from "@lucid-agents/http";
import { payments, paymentsFromEnv } from "@lucid-agents/payments";

const agent = await createAgent({
  name: process.env.AGENT_NAME ?? "contango-detector-agent",
  version: process.env.AGENT_VERSION ?? "1.0.0",
  description: process.env.AGENT_DESCRIPTION ?? "Analyzes term structure across commodity markets to identify backwardation/contango conditions for optimal entry/exit timing",
})
  .use(http())
  .use(payments({ config: paymentsFromEnv() }))
  .build();

const { app, addEntrypoint } = await createAgentApp(agent);

// Types for term structure analysis
export type MarketCondition = "backwardation" | "contango" | "neutral";
export type Signal = "buy" | "sell" | "hold";

export interface FuturesContract {
  symbol: string;
  expiryDate: string;
  price: number;
  daysToExpiry: number;
}

export interface TermStructurePoint {
  contract: FuturesContract;
  rollYield: number | null;
  annualizedRollYield: number | null;
}

export interface TermStructureAnalysis {
  commodity: string;
  marketCondition: MarketCondition;
  strength: number; // -1 to 1, negative = backwardation, positive = contango
  curve: TermStructurePoint[];
  signal: Signal;
  confidence: number; // 0 to 1
  reasoning: string;
}

export interface HistoricalPattern {
  date: string;
  condition: MarketCondition;
  strength: number;
  duration: number; // days in this condition
}

/**
 * Analyze term structure to determine market condition
 * Strategy: Buy in backwardation (negative roll yield), Sell in contango (positive roll yield)
 */
function analyzeTermStructure(contracts: FuturesContract[]): TermStructureAnalysis {
  if (contracts.length < 2) {
    throw new Error("Need at least 2 contracts to analyze term structure");
  }

  // Sort contracts by expiry date
  const sortedContracts = [...contracts].sort((a, b) =>
    new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()
  );

  const commodity = sortedContracts[0].symbol.replace(/[0-9\-]/g, '').trim();

  // Calculate roll yields between consecutive contracts
  const curve: TermStructurePoint[] = [];
  let totalRollYield = 0;
  let rollYieldCount = 0;

  for (let i = 0; i < sortedContracts.length; i++) {
    const contract = sortedContracts[i];
    let rollYield: number | null = null;
    let annualizedRollYield: number | null = null;

    if (i > 0) {
      const prevContract = sortedContracts[i - 1];
      const daysBetween = contract.daysToExpiry - prevContract.daysToExpiry;

      if (daysBetween > 0) {
        // Roll yield = (near price - far price) / far price
        rollYield = (prevContract.price - contract.price) / contract.price;
        // Annualize the roll yield
        annualizedRollYield = (rollYield / daysBetween) * 365;

        totalRollYield += rollYield;
        rollYieldCount++;
      }
    }

    curve.push({
      contract,
      rollYield,
      annualizedRollYield,
    });
  }

  // Calculate average roll yield to determine market condition
  const avgRollYield = rollYieldCount > 0 ? totalRollYield / rollYieldCount : 0;

  // Strength metric: normalized roll yield (-1 to 1)
  // Positive roll yield = backwardation (negative strength for trading signal perspective)
  // Negative roll yield = contango (positive strength)
  // Multiply by 10 to make 10% roll yield = 1.0 confidence (capped at 1.0)
  const strength = Math.max(-1, Math.min(1, -avgRollYield * 10));

  // Determine market condition
  let marketCondition: MarketCondition;
  if (avgRollYield > 0.01) {
    marketCondition = "backwardation"; // Positive roll yield = backwardation
  } else if (avgRollYield < -0.01) {
    marketCondition = "contango"; // Negative roll yield = contango
  } else {
    marketCondition = "neutral";
  }

  // Generate trading signal
  let signal: Signal;
  let confidence: number;
  let reasoning: string;

  if (marketCondition === "backwardation") {
    signal = "buy";
    confidence = Math.abs(strength);
    reasoning = `Market is in backwardation (avg roll yield: ${(avgRollYield * 100).toFixed(2)}%). Near-term contracts trading at premium to far-term. Positive roll yield expected. Strategy: BUY futures.`;
  } else if (marketCondition === "contango") {
    signal = "sell";
    confidence = Math.abs(strength);
    reasoning = `Market is in contango (avg roll yield: ${(avgRollYield * 100).toFixed(2)}%). Far-term contracts trading at premium to near-term. Negative roll yield expected. Strategy: SELL futures or avoid long positions.`;
  } else {
    signal = "hold";
    confidence = 0.3;
    reasoning = `Market is neutral (avg roll yield: ${(avgRollYield * 100).toFixed(2)}%). Term structure relatively flat. No clear directional bias. Strategy: HOLD or wait for better opportunity.`;
  }

  return {
    commodity,
    marketCondition,
    strength,
    curve,
    signal,
    confidence,
    reasoning,
  };
}

/**
 * Calculate expected roll yield for a position
 */
function calculateRollYield(nearPrice: number, farPrice: number, daysToRoll: number): {
  rollYield: number;
  annualizedRollYield: number;
  costPerDay: number;
} {
  const rollYield = (nearPrice - farPrice) / farPrice;
  const annualizedRollYield = (rollYield / daysToRoll) * 365;
  // Cost per day: positive if you gain (backwardation), negative if you lose (contango)
  const costPerDay = (nearPrice - farPrice) / daysToRoll;

  return {
    rollYield,
    annualizedRollYield,
    costPerDay,
  };
}

/**
 * Identify historical patterns in term structure
 */
function identifyHistoricalPatterns(history: Array<{ date: string; condition: MarketCondition; strength: number }>): {
  patterns: HistoricalPattern[];
  averageDuration: { backwardation: number; contango: number; neutral: number };
  transitionProbabilities: Record<string, Record<MarketCondition, number>>;
} {
  const patterns: HistoricalPattern[] = [];
  const durations: Record<MarketCondition, number[]> = {
    backwardation: [],
    contango: [],
    neutral: [],
  };

  let currentCondition: MarketCondition | null = null;
  let currentStart = 0;
  let currentStrength = 0;

  for (let i = 0; i < history.length; i++) {
    const entry = history[i];

    if (entry.condition !== currentCondition) {
      // Condition changed, record the pattern
      if (currentCondition !== null) {
        const duration = i - currentStart;
        patterns.push({
          date: history[currentStart].date,
          condition: currentCondition,
          strength: currentStrength / duration,
          duration,
        });
        durations[currentCondition].push(duration);
      }

      currentCondition = entry.condition;
      currentStart = i;
      currentStrength = entry.strength;
    } else {
      currentStrength += entry.strength;
    }
  }

  // Add final pattern
  if (currentCondition !== null) {
    const duration = history.length - currentStart;
    patterns.push({
      date: history[currentStart].date,
      condition: currentCondition,
      strength: currentStrength / duration,
      duration,
    });
    durations[currentCondition].push(duration);
  }

  // Calculate average durations
  const averageDuration = {
    backwardation: durations.backwardation.length > 0
      ? durations.backwardation.reduce((a, b) => a + b, 0) / durations.backwardation.length
      : 0,
    contango: durations.contango.length > 0
      ? durations.contango.reduce((a, b) => a + b, 0) / durations.contango.length
      : 0,
    neutral: durations.neutral.length > 0
      ? durations.neutral.reduce((a, b) => a + b, 0) / durations.neutral.length
      : 0,
  };

  // Calculate transition probabilities
  const transitions: Record<string, Record<MarketCondition, number>> = {
    backwardation: { backwardation: 0, contango: 0, neutral: 0 },
    contango: { backwardation: 0, contango: 0, neutral: 0 },
    neutral: { backwardation: 0, contango: 0, neutral: 0 },
  };

  for (let i = 0; i < patterns.length - 1; i++) {
    const from = patterns[i].condition;
    const to = patterns[i + 1].condition;
    transitions[from][to]++;
  }

  // Normalize to probabilities
  const transitionProbabilities: Record<string, Record<MarketCondition, number>> = {
    backwardation: { backwardation: 0, contango: 0, neutral: 0 },
    contango: { backwardation: 0, contango: 0, neutral: 0 },
    neutral: { backwardation: 0, contango: 0, neutral: 0 },
  };

  for (const from of Object.keys(transitions)) {
    const total = Object.values(transitions[from]).reduce((a, b) => a + b, 0);
    if (total > 0) {
      for (const to of Object.keys(transitions[from])) {
        transitionProbabilities[from][to as MarketCondition] = transitions[from][to as MarketCondition] / total;
      }
    }
  }

  return {
    patterns,
    averageDuration,
    transitionProbabilities,
  };
}

// Schema for analyzing term structure
const analyzeTermStructureSchema = z.object({
  commodity: z.string().min(1, "Commodity name is required"),
  contracts: z.array(z.object({
    symbol: z.string(),
    expiryDate: z.string(), // ISO date string
    price: z.number().positive(),
    daysToExpiry: z.number().int().nonnegative(),
  })).min(2, "At least 2 contracts required for term structure analysis"),
});

addEntrypoint({
  key: "analyze-term-structure",
  description: "Analyze term structure to identify backwardation/contango and generate trading signals",
  input: analyzeTermStructureSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof analyzeTermStructureSchema>;

    try {
      const analysis = analyzeTermStructure(input.contracts);

      return {
        output: {
          commodity: input.commodity,
          marketCondition: analysis.marketCondition,
          strength: analysis.strength,
          signal: analysis.signal,
          confidence: analysis.confidence,
          reasoning: analysis.reasoning,
          curve: analysis.curve,
          timestamp: new Date().toISOString(),
        },
      };
    } catch (error) {
      throw new Error(`Failed to analyze term structure: ${error instanceof Error ? error.message : String(error)}`);
    }
  },
});

// Schema for calculating roll yield
const calculateRollYieldSchema = z.object({
  nearPrice: z.number().positive("Near contract price must be positive"),
  farPrice: z.number().positive("Far contract price must be positive"),
  daysToRoll: z.number().int().positive("Days to roll must be positive"),
});

addEntrypoint({
  key: "calculate-roll-yield",
  description: "Calculate expected roll yield when rolling from near to far contract",
  input: calculateRollYieldSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof calculateRollYieldSchema>;

    const result = calculateRollYield(input.nearPrice, input.farPrice, input.daysToRoll);

    const interpretation = result.rollYield < 0
      ? `Negative roll yield (${(result.rollYield * 100).toFixed(2)}%) - market in CONTANGO. Rolling will cost ${Math.abs(result.costPerDay).toFixed(2)} per day.`
      : result.rollYield > 0
      ? `Positive roll yield (${(result.rollYield * 100).toFixed(2)}%) - market in BACKWARDATION. Rolling will gain ${Math.abs(result.costPerDay).toFixed(2)} per day.`
      : "Neutral roll yield - no cost or gain from rolling.";

    return {
      output: {
        nearPrice: input.nearPrice,
        farPrice: input.farPrice,
        daysToRoll: input.daysToRoll,
        rollYield: result.rollYield,
        rollYieldPercent: result.rollYield * 100,
        annualizedRollYield: result.annualizedRollYield,
        annualizedRollYieldPercent: result.annualizedRollYield * 100,
        costPerDay: result.costPerDay,
        interpretation,
      },
    };
  },
});

// Schema for historical pattern analysis
const analyzeHistoricalPatternsSchema = z.object({
  commodity: z.string().min(1, "Commodity name is required"),
  history: z.array(z.object({
    date: z.string(), // ISO date string
    condition: z.enum(["backwardation", "contango", "neutral"]),
    strength: z.number().min(-1).max(1),
  })).min(2, "At least 2 historical data points required"),
});

addEntrypoint({
  key: "analyze-historical-patterns",
  description: "Analyze historical term structure patterns to identify trends and transition probabilities",
  input: analyzeHistoricalPatternsSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof analyzeHistoricalPatternsSchema>;

    try {
      const result = identifyHistoricalPatterns(input.history);

      return {
        output: {
          commodity: input.commodity,
          totalDataPoints: input.history.length,
          patternsIdentified: result.patterns.length,
          patterns: result.patterns,
          averageDuration: result.averageDuration,
          transitionProbabilities: result.transitionProbabilities,
          insights: {
            mostCommonCondition: Object.entries(result.averageDuration)
              .sort((a, b) => b[1] - a[1])[0][0],
            avgBackwardationDuration: result.averageDuration.backwardation,
            avgContangoDuration: result.averageDuration.contango,
          },
        },
      };
    } catch (error) {
      throw new Error(`Failed to analyze historical patterns: ${error instanceof Error ? error.message : String(error)}`);
    }
  },
});

// Schema for optimal entry/exit timing
const getOptimalTimingSchema = z.object({
  commodity: z.string().min(1, "Commodity name is required"),
  contracts: z.array(z.object({
    symbol: z.string(),
    expiryDate: z.string(),
    price: z.number().positive(),
    daysToExpiry: z.number().int().nonnegative(),
  })).min(2),
  riskTolerance: z.enum(["low", "medium", "high"]).default("medium"),
  positionType: z.enum(["long", "short"]).optional(),
});

addEntrypoint({
  key: "get-optimal-timing",
  description: "Determine optimal entry/exit timing based on term structure analysis and risk tolerance",
  input: getOptimalTimingSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof getOptimalTimingSchema>;

    try {
      const analysis = analyzeTermStructure(input.contracts);

      // Adjust confidence threshold based on risk tolerance
      const confidenceThresholds = {
        low: 0.7,
        medium: 0.5,
        high: 0.3,
      };
      const threshold = confidenceThresholds[input.riskTolerance];

      // Determine if we should take action
      const shouldAct = analysis.confidence >= threshold;

      // If position type is specified, check if it aligns with signal
      let recommendation: string;
      let action: "enter" | "exit" | "hold" | "wait";

      if (input.positionType) {
        if (input.positionType === "long") {
          if (analysis.signal === "buy" && shouldAct) {
            action = "hold";
            recommendation = "HOLD your long position. Market is in backwardation, favorable for longs.";
          } else if (analysis.signal === "sell" && shouldAct) {
            action = "exit";
            recommendation = "EXIT your long position. Market is in contango, unfavorable for longs.";
          } else {
            action = "hold";
            recommendation = "HOLD your long position. Market is neutral, wait for better conditions.";
          }
        } else {
          // short position
          if (analysis.signal === "sell" && shouldAct) {
            action = "hold";
            recommendation = "HOLD your short position. Market is in contango, favorable for shorts.";
          } else if (analysis.signal === "buy" && shouldAct) {
            action = "exit";
            recommendation = "EXIT your short position. Market is in backwardation, unfavorable for shorts.";
          } else {
            action = "hold";
            recommendation = "HOLD your short position. Market is neutral, wait for better conditions.";
          }
        }
      } else {
        // No existing position, determine entry
        if (shouldAct) {
          action = "enter";
          if (analysis.signal === "buy") {
            recommendation = "ENTER a long position. Market is in backwardation, positive roll yield expected.";
          } else if (analysis.signal === "sell") {
            recommendation = "ENTER a short position. Market is in contango, negative roll yield for longs.";
          } else {
            action = "wait";
            recommendation = "WAIT for better opportunity. Market is neutral.";
          }
        } else {
          action = "wait";
          recommendation = `WAIT for higher confidence signal. Current confidence (${(analysis.confidence * 100).toFixed(0)}%) below threshold (${(threshold * 100).toFixed(0)}%) for ${input.riskTolerance} risk tolerance.`;
        }
      }

      return {
        output: {
          commodity: input.commodity,
          marketCondition: analysis.marketCondition,
          strength: analysis.strength,
          signal: analysis.signal,
          confidence: analysis.confidence,
          riskTolerance: input.riskTolerance,
          confidenceThreshold: threshold,
          shouldAct,
          action,
          recommendation,
          reasoning: analysis.reasoning,
          timestamp: new Date().toISOString(),
        },
      };
    } catch (error) {
      throw new Error(`Failed to determine optimal timing: ${error instanceof Error ? error.message : String(error)}`);
    }
  },
});

export { app };
