import { z } from "zod";
import { createAgentApp } from "@lucid-agents/hono";
import { createAgent } from "@lucid-agents/core";
import { http } from "@lucid-agents/http";
import { payments, paymentsFromEnv } from "@lucid-agents/payments";

// Types for portfolio management
interface Position {
  symbol: string;
  commodity?: string;
  quantity: number;
  entryPrice: number;
  currentPrice: number;
  contractSize?: number;
  marginRequired?: number;
  entryDate?: string;
  expectedReturn?: number;
  risk?: number;
  returns?: number[];
}

interface PortfolioMetrics {
  totalValue: number;
  totalPnL: number;
  totalPnLPercentage: number;
  marginUsed: number;
  availableCapital: number;
  utilizationRate: number;
}

// Create the agent
const agent = await createAgent({
  name: process.env.AGENT_NAME ?? "portfolio-tracker-agent",
  version: process.env.AGENT_VERSION ?? "0.1.0",
  description: process.env.AGENT_DESCRIPTION ?? "Multi-commodity portfolio performance analytics with P&L tracking, margin utilization, and capital allocation optimization",
})
  .use(http())
  .use(payments({ config: paymentsFromEnv() }))
  .build();

const { app, addEntrypoint } = await createAgentApp(agent);

// Utility functions
function calculatePositionPnL(position: Position): number {
  const contractSize = position.contractSize ?? 1;
  const priceDiff = position.currentPrice - position.entryPrice;
  return priceDiff * position.quantity * contractSize;
}

function calculatePositionValue(position: Position): number {
  const contractSize = position.contractSize ?? 1;
  return position.currentPrice * position.quantity * contractSize;
}

function calculateCorrelation(returns1: number[], returns2: number[]): number {
  if (returns1.length !== returns2.length || returns1.length === 0) {
    return 0;
  }

  const n = returns1.length;
  const mean1 = returns1.reduce((sum, r) => sum + r, 0) / n;
  const mean2 = returns2.reduce((sum, r) => sum + r, 0) / n;

  let numerator = 0;
  let sumSq1 = 0;
  let sumSq2 = 0;

  for (let i = 0; i < n; i++) {
    const diff1 = returns1[i] - mean1;
    const diff2 = returns2[i] - mean2;
    numerator += diff1 * diff2;
    sumSq1 += diff1 * diff1;
    sumSq2 += diff2 * diff2;
  }

  const denominator = Math.sqrt(sumSq1 * sumSq2);
  if (denominator === 0) return 0;

  return numerator / denominator;
}

function calculateSharpeRatio(returns: number[], riskFreeRate: number = 0): number {
  if (returns.length === 0) return 0;

  const avgReturn = returns.reduce((sum, r) => sum + r, 0) / returns.length;
  const variance = returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length;
  const stdDev = Math.sqrt(variance);

  if (stdDev === 0) return 0;
  return (avgReturn - riskFreeRate) / stdDev;
}

// Schema for adding a position
const addPositionSchema = z.object({
  symbol: z.string().min(1, "Symbol is required"),
  commodity: z.string().optional(),
  quantity: z.number().int().positive("Quantity must be positive"),
  entryPrice: z.number().positive("Entry price must be positive"),
  currentPrice: z.number().positive("Current price must be positive"),
  marginRequired: z.number().nonnegative().optional(),
  contractSize: z.number().positive().optional().default(1),
});

addEntrypoint({
  key: "add-position",
  description: "Add a new position to track in the portfolio",
  input: addPositionSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof addPositionSchema>;

    const pnl = calculatePositionPnL(input);
    const value = calculatePositionValue(input);
    const pnlPercentage = ((input.currentPrice - input.entryPrice) / input.entryPrice) * 100;

    return {
      output: {
        position: {
          symbol: input.symbol,
          commodity: input.commodity,
          quantity: input.quantity,
          entryPrice: input.entryPrice,
          currentPrice: input.currentPrice,
          contractSize: input.contractSize,
          marginRequired: input.marginRequired,
        },
        metrics: {
          currentValue: value,
          unrealizedPnL: pnl,
          pnlPercentage,
          status: pnl >= 0 ? "profit" : "loss",
        },
      },
    };
  },
});

// Schema for calculating portfolio P&L
const calculatePortfolioPnLSchema = z.object({
  positions: z.array(z.object({
    symbol: z.string(),
    quantity: z.number(),
    entryPrice: z.number().positive(),
    currentPrice: z.number().positive(),
    contractSize: z.number().positive().optional().default(1),
  })).min(1, "At least one position is required"),
});

addEntrypoint({
  key: "calculate-portfolio-pnl",
  description: "Calculate profit and loss for the entire portfolio",
  input: calculatePortfolioPnLSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof calculatePortfolioPnLSchema>;

    const positionDetails = input.positions.map(position => {
      const pnl = calculatePositionPnL(position);
      const value = calculatePositionValue(position);
      const pnlPercentage = ((position.currentPrice - position.entryPrice) / position.entryPrice) * 100;

      return {
        symbol: position.symbol,
        unrealizedPnL: pnl,
        currentValue: value,
        pnlPercentage,
      };
    });

    const totalPnL = positionDetails.reduce((sum, p) => sum + p.unrealizedPnL, 0);
    const totalValue = positionDetails.reduce((sum, p) => sum + p.currentValue, 0);
    const initialValue = input.positions.reduce((sum, p) =>
      sum + (p.entryPrice * p.quantity * (p.contractSize ?? 1)), 0
    );
    const totalPnLPercentage = initialValue > 0 ? (totalPnL / initialValue) * 100 : 0;

    return {
      output: {
        portfolioMetrics: {
          totalPositions: input.positions.length,
          totalValue,
          totalPnL,
          totalPnLPercentage,
          status: totalPnL >= 0 ? "profit" : "loss",
        },
        positionBreakdown: positionDetails,
      },
    };
  },
});

// Schema for analyzing margin utilization
const analyzeMarginUtilizationSchema = z.object({
  totalCapital: z.number().positive("Total capital must be positive"),
  positions: z.array(z.object({
    symbol: z.string(),
    marginRequired: z.number().nonnegative(),
  })).min(1, "At least one position is required"),
  safetyBuffer: z.number().min(0).max(1).optional().default(0.2),
});

addEntrypoint({
  key: "analyze-margin-utilization",
  description: "Analyze margin usage and available capital",
  input: analyzeMarginUtilizationSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof analyzeMarginUtilizationSchema>;

    const totalMarginUsed = input.positions.reduce((sum, p) => sum + p.marginRequired, 0);
    const availableCapital = input.totalCapital - totalMarginUsed;
    const utilizationRate = (totalMarginUsed / input.totalCapital) * 100;
    const safeUtilizationThreshold = (1 - input.safetyBuffer) * 100;

    const positionMargins = input.positions.map(p => ({
      symbol: p.symbol,
      marginRequired: p.marginRequired,
      percentageOfCapital: (p.marginRequired / input.totalCapital) * 100,
    }));

    const warnings = [];
    if (utilizationRate > safeUtilizationThreshold) {
      warnings.push(`Margin utilization (${utilizationRate.toFixed(2)}%) exceeds safe threshold (${safeUtilizationThreshold.toFixed(2)}%)`);
    }
    if (availableCapital < input.totalCapital * input.safetyBuffer) {
      warnings.push(`Available capital is below recommended safety buffer`);
    }

    return {
      output: {
        capitalMetrics: {
          totalCapital: input.totalCapital,
          marginUsed: totalMarginUsed,
          availableCapital,
          utilizationRate,
          safetyBuffer: input.safetyBuffer * 100,
        },
        positionMargins,
        status: utilizationRate > safeUtilizationThreshold ? "warning" : "healthy",
        warnings,
      },
    };
  },
});

// Schema for optimizing capital allocation
const optimizeCapitalAllocationSchema = z.object({
  totalCapital: z.number().positive("Total capital must be positive"),
  positions: z.array(z.object({
    symbol: z.string(),
    expectedReturn: z.number(),
    risk: z.number().positive(),
    marginRequired: z.number().nonnegative(),
  })).min(1, "At least one position is required"),
  maxPositionSize: z.number().min(0).max(1).optional().default(0.25),
});

addEntrypoint({
  key: "optimize-capital-allocation",
  description: "Optimize capital distribution across positions using risk-adjusted returns",
  input: optimizeCapitalAllocationSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof optimizeCapitalAllocationSchema>;

    // Calculate Sharpe-like ratios for each position
    const positionScores = input.positions.map(p => ({
      symbol: p.symbol,
      expectedReturn: p.expectedReturn,
      risk: p.risk,
      marginRequired: p.marginRequired,
      sharpeRatio: p.risk > 0 ? p.expectedReturn / p.risk : 0,
    }));

    // Sort by Sharpe ratio (higher is better)
    positionScores.sort((a, b) => b.sharpeRatio - a.sharpeRatio);

    // Allocate capital proportionally to Sharpe ratios, respecting constraints
    const totalSharpe = positionScores.reduce((sum, p) => sum + Math.max(0, p.sharpeRatio), 0);

    const allocations = positionScores.map(p => {
      const rawAllocation = totalSharpe > 0 ? (Math.max(0, p.sharpeRatio) / totalSharpe) * input.totalCapital : 0;
      const maxAllocation = input.totalCapital * input.maxPositionSize;
      const allocation = Math.min(rawAllocation, maxAllocation);
      const allocationPercentage = (allocation / input.totalCapital) * 100;

      return {
        symbol: p.symbol,
        recommendedAllocation: allocation,
        allocationPercentage,
        sharpeRatio: p.sharpeRatio,
        expectedReturn: p.expectedReturn,
        risk: p.risk,
        currentMarginRequired: p.marginRequired,
      };
    });

    const totalAllocated = allocations.reduce((sum, a) => sum + a.recommendedAllocation, 0);
    const unallocated = input.totalCapital - totalAllocated;

    return {
      output: {
        optimizationMetrics: {
          totalCapital: input.totalCapital,
          totalAllocated,
          unallocated,
          allocationEfficiency: (totalAllocated / input.totalCapital) * 100,
        },
        allocations,
        recommendations: allocations.slice(0, 3).map(a =>
          `Consider ${a.symbol}: ${a.allocationPercentage.toFixed(2)}% allocation (Sharpe: ${a.sharpeRatio.toFixed(3)})`
        ),
      },
    };
  },
});

// Schema for generating performance report
const generatePerformanceReportSchema = z.object({
  positions: z.array(z.object({
    symbol: z.string(),
    entryPrice: z.number().positive(),
    currentPrice: z.number().positive(),
    quantity: z.number().positive(),
    contractSize: z.number().positive().optional().default(1),
    entryDate: z.string().optional(),
  })).min(1, "At least one position is required"),
  totalCapital: z.number().positive("Total capital must be positive"),
});

addEntrypoint({
  key: "generate-performance-report",
  description: "Generate comprehensive performance analytics and reporting",
  input: generatePerformanceReportSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof generatePerformanceReportSchema>;

    const positionAnalysis = input.positions.map(position => {
      const pnl = calculatePositionPnL(position);
      const value = calculatePositionValue(position);
      const pnlPercentage = ((position.currentPrice - position.entryPrice) / position.entryPrice) * 100;
      const contribution = (pnl / input.totalCapital) * 100;

      return {
        symbol: position.symbol,
        entryPrice: position.entryPrice,
        currentPrice: position.currentPrice,
        quantity: position.quantity,
        unrealizedPnL: pnl,
        pnlPercentage,
        currentValue: value,
        capitalContribution: contribution,
        entryDate: position.entryDate,
      };
    });

    const totalPnL = positionAnalysis.reduce((sum, p) => sum + p.unrealizedPnL, 0);
    const totalValue = positionAnalysis.reduce((sum, p) => sum + p.currentValue, 0);
    const winningPositions = positionAnalysis.filter(p => p.unrealizedPnL > 0);
    const losingPositions = positionAnalysis.filter(p => p.unrealizedPnL < 0);
    const winRate = positionAnalysis.length > 0
      ? (winningPositions.length / positionAnalysis.length) * 100
      : 0;

    const avgWin = winningPositions.length > 0
      ? winningPositions.reduce((sum, p) => sum + p.unrealizedPnL, 0) / winningPositions.length
      : 0;
    const avgLoss = losingPositions.length > 0
      ? losingPositions.reduce((sum, p) => sum + p.unrealizedPnL, 0) / losingPositions.length
      : 0;
    const profitFactor = avgLoss !== 0 ? Math.abs(avgWin / avgLoss) : 0;

    // Best and worst performers
    const sorted = [...positionAnalysis].sort((a, b) => b.unrealizedPnL - a.unrealizedPnL);
    const bestPerformer = sorted[0];
    const worstPerformer = sorted[sorted.length - 1];

    return {
      output: {
        summary: {
          totalPositions: positionAnalysis.length,
          totalValue,
          totalPnL,
          returnOnCapital: (totalPnL / input.totalCapital) * 100,
          winningPositions: winningPositions.length,
          losingPositions: losingPositions.length,
          winRate,
        },
        performanceMetrics: {
          averageWin: avgWin,
          averageLoss: avgLoss,
          profitFactor,
          largestWin: bestPerformer?.unrealizedPnL ?? 0,
          largestLoss: worstPerformer?.unrealizedPnL ?? 0,
        },
        topPerformers: {
          best: bestPerformer ? {
            symbol: bestPerformer.symbol,
            pnl: bestPerformer.unrealizedPnL,
            pnlPercentage: bestPerformer.pnlPercentage,
          } : null,
          worst: worstPerformer ? {
            symbol: worstPerformer.symbol,
            pnl: worstPerformer.unrealizedPnL,
            pnlPercentage: worstPerformer.pnlPercentage,
          } : null,
        },
        positions: positionAnalysis,
      },
    };
  },
});

// Schema for analyzing position correlations
const analyzeCorrelationsSchema = z.object({
  positions: z.array(z.object({
    symbol: z.string(),
    commodity: z.string(),
    returns: z.array(z.number()).min(2, "At least 2 return observations required"),
  })).min(2, "At least two positions required for correlation analysis"),
});

addEntrypoint({
  key: "analyze-correlations",
  description: "Analyze correlations between positions to identify risk concentration",
  input: analyzeCorrelationsSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof analyzeCorrelationsSchema>;

    // Calculate pairwise correlations
    const correlationMatrix: Array<{
      position1: string;
      position2: string;
      correlation: number;
      interpretation: string;
    }> = [];

    for (let i = 0; i < input.positions.length; i++) {
      for (let j = i + 1; j < input.positions.length; j++) {
        const pos1 = input.positions[i];
        const pos2 = input.positions[j];
        const correlation = calculateCorrelation(pos1.returns, pos2.returns);

        let interpretation = "low";
        if (Math.abs(correlation) > 0.7) {
          interpretation = "high";
        } else if (Math.abs(correlation) > 0.4) {
          interpretation = "moderate";
        }

        correlationMatrix.push({
          position1: pos1.symbol,
          position2: pos2.symbol,
          correlation,
          interpretation,
        });
      }
    }

    // Find highly correlated pairs (potential risk concentration)
    const highlyCorrelated = correlationMatrix.filter(c => Math.abs(c.correlation) > 0.7);

    // Calculate portfolio-level metrics
    const avgCorrelation = correlationMatrix.length > 0
      ? correlationMatrix.reduce((sum, c) => sum + c.correlation, 0) / correlationMatrix.length
      : 0;

    const diversificationScore = Math.max(0, 100 * (1 - Math.abs(avgCorrelation)));

    const warnings = [];
    if (highlyCorrelated.length > 0) {
      warnings.push(`Found ${highlyCorrelated.length} highly correlated position pairs - potential risk concentration`);
    }
    if (avgCorrelation > 0.5) {
      warnings.push(`Average correlation (${avgCorrelation.toFixed(3)}) is high - portfolio may lack diversification`);
    }

    return {
      output: {
        correlationAnalysis: {
          totalPairs: correlationMatrix.length,
          averageCorrelation: avgCorrelation,
          highlyCorrelatedPairs: highlyCorrelated.length,
          diversificationScore,
        },
        correlationMatrix,
        highlyCorrelated,
        recommendations: [
          diversificationScore < 50
            ? "Consider reducing exposure to highly correlated positions"
            : "Portfolio shows good diversification",
          highlyCorrelated.length > 0
            ? `Review these highly correlated pairs: ${highlyCorrelated.map(c => `${c.position1}-${c.position2}`).join(", ")}`
            : "No significant correlation concerns detected",
        ],
        warnings,
      },
    };
  },
});

export { app };
