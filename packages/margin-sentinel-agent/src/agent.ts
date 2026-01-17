import { z } from "zod";
import { createAgentApp } from "@lucid-agents/hono";
import { createAgent } from "@lucid-agents/core";
import { http } from "@lucid-agents/http";
import { payments, paymentsFromEnv } from "@lucid-agents/payments";
import { MarginMonitor } from "./margin-monitor";
import {
  AccountStateSchema,
  MarginConfigSchema,
  AlertLevel,
} from "./types";

const agent = await createAgent({
  name: process.env.AGENT_NAME ?? "margin-sentinel",
  version: process.env.AGENT_VERSION ?? "1.0.0",
  description:
    process.env.AGENT_DESCRIPTION ??
    "Monitors margin requirements, tracks daily loss limits, and triggers kill switch alerts to prevent catastrophic drawdowns",
})
  .use(http())
  .use(payments({ config: paymentsFromEnv() }))
  .build();

const { app, addEntrypoint }: any = await createAgentApp(agent);

// Create a shared monitor instance
// In production, you might want to persist state across requests
const monitorInstances = new Map<string, MarginMonitor>();

function getMonitor(accountId: string, config?: any): MarginMonitor {
  if (!monitorInstances.has(accountId)) {
    const validatedConfig = config
      ? MarginConfigSchema.parse(config)
      : MarginConfigSchema.parse({});
    monitorInstances.set(accountId, new MarginMonitor(validatedConfig));
  }
  return monitorInstances.get(accountId)!;
}

/**
 * Monitor account for margin and loss limits
 */
const monitorAccountSchema = z.object({
  accountState: AccountStateSchema,
  config: MarginConfigSchema.optional(),
});

addEntrypoint({
  key: "monitor",
  description: "Monitor account state for margin requirements and daily loss limits",
  input: monitorAccountSchema,
  handler: async (ctx: any) => {
    const input = ctx.input as z.infer<typeof monitorAccountSchema>;

    const monitor = getMonitor(input.accountState.accountId, input.config);
    const alerts = monitor.checkAccount(input.accountState);

    const killSwitchActive = monitor.isKillSwitchActive();
    const criticalAlerts = alerts.filter(
      (alert) =>
        alert.level === AlertLevel.CRITICAL ||
        alert.level === AlertLevel.KILL_SWITCH
    );

    return {
      output: {
        success: true,
        alerts,
        killSwitchActive,
        message:
          criticalAlerts.length > 0
            ? `${criticalAlerts.length} critical alert(s) detected`
            : "No critical alerts",
        accountId: input.accountState.accountId,
      },
    };
  },
});

/**
 * Get daily loss state
 */
const getDailyLossSchema = z.object({
  accountId: z.string(),
  config: MarginConfigSchema.optional(),
});

addEntrypoint({
  key: "get-daily-loss",
  description: "Get current daily loss state for an account",
  input: getDailyLossSchema,
  handler: async (ctx: any) => {
    const input = ctx.input as z.infer<typeof getDailyLossSchema>;

    const monitor = getMonitor(input.accountId, input.config);
    const dailyLossState = monitor.getDailyLossState();

    return {
      output: {
        success: true,
        dailyLossState,
        message: dailyLossState
          ? `Daily loss: ${dailyLossState.lossPercentage.toFixed(2)}%`
          : "No daily loss data available yet",
      },
    };
  },
});

/**
 * Get capital utilization metrics
 */
const getCapitalUtilizationSchema = z.object({
  accountState: AccountStateSchema,
  config: MarginConfigSchema.optional(),
});

addEntrypoint({
  key: "get-capital-utilization",
  description: "Calculate capital utilization metrics for current account state",
  input: getCapitalUtilizationSchema,
  handler: async (ctx: any) => {
    const input = ctx.input as z.infer<typeof getCapitalUtilizationSchema>;

    const monitor = getMonitor(input.accountState.accountId, input.config);
    const capitalUtilization = monitor.calculateCapitalUtilization(
      input.accountState
    );

    return {
      output: {
        success: true,
        capitalUtilization,
        message: `Capital utilization: ${capitalUtilization.utilizationPercentage.toFixed(2)}%`,
      },
    };
  },
});

/**
 * Check kill switch status
 */
const checkKillSwitchSchema = z.object({
  accountId: z.string(),
  config: MarginConfigSchema.optional(),
});

addEntrypoint({
  key: "check-kill-switch",
  description: "Check if kill switch is currently active for an account",
  input: checkKillSwitchSchema,
  handler: async (ctx: any) => {
    const input = ctx.input as z.infer<typeof checkKillSwitchSchema>;

    const monitor = getMonitor(input.accountId, input.config);
    const killSwitchActive = monitor.isKillSwitchActive();

    return {
      output: {
        success: true,
        killSwitchActive,
        message: killSwitchActive
          ? "Kill switch is ACTIVE - trading should be halted"
          : "Kill switch is inactive",
      },
    };
  },
});

/**
 * Reset kill switch (use with extreme caution)
 */
const resetKillSwitchSchema = z.object({
  accountId: z.string(),
  confirmation: z.literal("RESET_KILL_SWITCH"),
  config: MarginConfigSchema.optional(),
});

addEntrypoint({
  key: "reset-kill-switch",
  description: "Reset the kill switch for an account (requires confirmation)",
  input: resetKillSwitchSchema,
  handler: async (ctx: any) => {
    const input = ctx.input as z.infer<typeof resetKillSwitchSchema>;

    const monitor = getMonitor(input.accountId, input.config);
    monitor.resetKillSwitch();

    return {
      output: {
        success: true,
        killSwitchActive: false,
        message: "Kill switch has been reset",
      },
    };
  },
});

/**
 * Get all alerts for an account
 */
const getAlertsSchema = z.object({
  accountId: z.string(),
  config: MarginConfigSchema.optional(),
});

addEntrypoint({
  key: "get-alerts",
  description: "Get all accumulated alerts for an account",
  input: getAlertsSchema,
  handler: async (ctx: any) => {
    const input = ctx.input as z.infer<typeof getAlertsSchema>;

    const monitor = getMonitor(input.accountId, input.config);
    const alerts = monitor.getAlerts();

    return {
      output: {
        success: true,
        alerts,
        count: alerts.length,
      },
    };
  },
});

/**
 * Clear alerts for an account
 */
const clearAlertsSchema = z.object({
  accountId: z.string(),
  config: MarginConfigSchema.optional(),
});

addEntrypoint({
  key: "clear-alerts",
  description: "Clear all accumulated alerts for an account",
  input: clearAlertsSchema,
  handler: async (ctx: any) => {
    const input = ctx.input as z.infer<typeof clearAlertsSchema>;

    const monitor = getMonitor(input.accountId, input.config);
    monitor.clearAlerts();

    return {
      output: {
        success: true,
        message: "Alerts cleared",
      },
    };
  },
});

export { app };
