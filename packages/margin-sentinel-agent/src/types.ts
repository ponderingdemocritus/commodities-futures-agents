import { z } from "zod";

/**
 * Position information for margin calculations
 */
export const PositionSchema = z.object({
  symbol: z.string(),
  contracts: z.number(),
  entryPrice: z.number(),
  currentPrice: z.number(),
  margin: z.number(),
});

export type Position = z.infer<typeof PositionSchema>;

/**
 * Account state for margin monitoring
 */
export const AccountStateSchema = z.object({
  accountId: z.string(),
  balance: z.number(),
  equity: z.number(),
  usedMargin: z.number(),
  freeMargin: z.number(),
  marginLevel: z.number(), // percentage
  positions: z.array(PositionSchema),
  timestamp: z.string().datetime(),
});

export type AccountState = z.infer<typeof AccountStateSchema>;

/**
 * Daily loss tracking state
 */
export const DailyLossStateSchema = z.object({
  date: z.string(),
  startingBalance: z.number(),
  currentBalance: z.number(),
  totalLoss: z.number(),
  lossPercentage: z.number(),
  maxDailyLoss: z.number(), // percentage threshold
  killSwitchTriggered: z.boolean(),
});

export type DailyLossState = z.infer<typeof DailyLossStateSchema>;

/**
 * Margin call alert levels
 */
export enum AlertLevel {
  INFO = "INFO",
  WARNING = "WARNING",
  CRITICAL = "CRITICAL",
  KILL_SWITCH = "KILL_SWITCH",
}

/**
 * Alert message structure
 */
export const AlertSchema = z.object({
  level: z.nativeEnum(AlertLevel),
  message: z.string(),
  timestamp: z.string().datetime(),
  data: z.record(z.string(), z.any()).optional(),
});

export type Alert = z.infer<typeof AlertSchema>;

/**
 * Margin monitoring configuration
 */
export const MarginConfigSchema = z.object({
  marginCallThreshold: z.number().default(120), // percentage
  marginWarningThreshold: z.number().default(150), // percentage
  maxDailyLossPercentage: z.number().default(2), // percentage
  killSwitchEnabled: z.boolean().default(true),
  checkIntervalMs: z.number().default(60000), // 1 minute
});

export type MarginConfig = z.infer<typeof MarginConfigSchema>;

/**
 * Capital utilization metrics
 */
export const CapitalUtilizationSchema = z.object({
  totalCapital: z.number(),
  usedCapital: z.number(),
  freeCapital: z.number(),
  utilizationPercentage: z.number(),
  positionCount: z.number(),
  averageMarginPerPosition: z.number(),
  timestamp: z.string().datetime(),
});

export type CapitalUtilization = z.infer<typeof CapitalUtilizationSchema>;
