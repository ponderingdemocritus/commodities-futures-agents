/**
 * Basic usage example for Margin Sentinel Agent
 *
 * This example demonstrates how to use the agent to monitor margin
 * and daily loss limits for a trading account.
 */

import { MarginMonitor, type AccountState, type MarginConfig } from "../src/margin-monitor";
import { AlertLevel } from "../src/types";

// Configuration
const config: MarginConfig = {
  marginCallThreshold: 120, // Critical alert at 120% margin level
  marginWarningThreshold: 150, // Warning at 150% margin level
  maxDailyLossPercentage: 2, // Kill switch at 2% daily loss
  killSwitchEnabled: true,
  checkIntervalMs: 60000, // Check every minute
};

// Create monitor instance
const monitor = new MarginMonitor(config);

// Example 1: Healthy Account
console.log("=== Example 1: Healthy Account ===");
const healthyAccount: AccountState = {
  accountId: "ACC-001",
  balance: 50000,
  equity: 50000,
  usedMargin: 20000,
  freeMargin: 30000,
  marginLevel: 250, // 250% margin level - healthy
  positions: [
    {
      symbol: "CLZ4", // Crude Oil Dec 2024
      contracts: 2,
      entryPrice: 75.5,
      currentPrice: 76.0,
      margin: 10000,
    },
    {
      symbol: "NGZ4", // Natural Gas Dec 2024
      contracts: 3,
      entryPrice: 3.2,
      currentPrice: 3.3,
      margin: 10000,
    },
  ],
  timestamp: new Date().toISOString(),
};

let alerts = monitor.checkAccount(healthyAccount);
console.log(`Alerts generated: ${alerts.length}`);
console.log(`Kill switch active: ${monitor.isKillSwitchActive()}`);

const utilization = monitor.calculateCapitalUtilization(healthyAccount);
console.log(`Capital utilization: ${utilization.utilizationPercentage.toFixed(2)}%`);
console.log("");

// Example 2: Warning Level
console.log("=== Example 2: Margin Warning ===");
const warningAccount: AccountState = {
  ...healthyAccount,
  usedMargin: 35000,
  freeMargin: 15000,
  marginLevel: 142.9, // Below 150% warning threshold
};

alerts = monitor.checkAccount(warningAccount);
console.log(`Alerts generated: ${alerts.length}`);
for (const alert of alerts) {
  console.log(`[${alert.level}] ${alert.message}`);
}
console.log("");

// Example 3: Margin Call
console.log("=== Example 3: Margin Call ===");
const marginCallAccount: AccountState = {
  ...healthyAccount,
  usedMargin: 42000,
  freeMargin: 8000,
  marginLevel: 119, // Below 120% critical threshold
};

alerts = monitor.checkAccount(marginCallAccount);
console.log(`Alerts generated: ${alerts.length}`);
for (const alert of alerts) {
  console.log(`[${alert.level}] ${alert.message}`);
  if (alert.level === AlertLevel.CRITICAL) {
    console.log("CRITICAL ALERT DATA:", JSON.stringify(alert.data, null, 2));
  }
}
console.log("");

// Example 4: Daily Loss Approaching Limit
console.log("=== Example 4: Daily Loss Warning ===");
monitor.clearAlerts(); // Clear previous alerts

// First check establishes starting balance
const morningAccount: AccountState = {
  ...healthyAccount,
  balance: 50000,
};
monitor.checkAccount(morningAccount);

// Later in the day - 1.6% loss (80% of 2% limit)
const afternoonAccount: AccountState = {
  ...healthyAccount,
  balance: 49200, // 1.6% loss
  equity: 49200,
};

alerts = monitor.checkAccount(afternoonAccount);
console.log(`Alerts generated: ${alerts.length}`);

const dailyLoss = monitor.getDailyLossState();
if (dailyLoss) {
  console.log(`Daily loss: ${dailyLoss.lossPercentage.toFixed(2)}%`);
  console.log(`Kill switch triggered: ${dailyLoss.killSwitchTriggered}`);
}

for (const alert of alerts) {
  console.log(`[${alert.level}] ${alert.message}`);
}
console.log("");

// Example 5: Kill Switch Activation
console.log("=== Example 5: Kill Switch Activation ===");

// 2.5% loss - exceeds limit
const killSwitchAccount: AccountState = {
  ...healthyAccount,
  balance: 48750, // 2.5% loss from 50000
  equity: 48750,
};

alerts = monitor.checkAccount(killSwitchAccount);
console.log(`Alerts generated: ${alerts.length}`);
console.log(`Kill switch active: ${monitor.isKillSwitchActive()}`);

for (const alert of alerts) {
  console.log(`[${alert.level}] ${alert.message}`);
  if (alert.level === AlertLevel.KILL_SWITCH) {
    console.log("KILL SWITCH DATA:", JSON.stringify(alert.data, null, 2));
  }
}

// Demonstrate that trading should stop
if (monitor.isKillSwitchActive()) {
  console.log("\n⛔ TRADING HALTED - Kill switch is active!");
  console.log("No new trades should be executed until kill switch is reset.");
}

console.log("");

// Example 6: Capital Utilization Analytics
console.log("=== Example 6: Capital Utilization Analytics ===");
const utilizationMetrics = monitor.calculateCapitalUtilization(healthyAccount);

console.log("Capital Utilization Metrics:");
console.log(`- Total Capital: $${utilizationMetrics.totalCapital.toLocaleString()}`);
console.log(`- Used Capital: $${utilizationMetrics.usedCapital.toLocaleString()}`);
console.log(`- Free Capital: $${utilizationMetrics.freeCapital.toLocaleString()}`);
console.log(`- Utilization: ${utilizationMetrics.utilizationPercentage.toFixed(2)}%`);
console.log(`- Position Count: ${utilizationMetrics.positionCount}`);
console.log(
  `- Avg Margin/Position: $${utilizationMetrics.averageMarginPerPosition.toLocaleString()}`
);
console.log("");

// Example 7: Alert Management
console.log("=== Example 7: Alert Management ===");
const allAlerts = monitor.getAlerts();
console.log(`Total accumulated alerts: ${allAlerts.length}`);

// Group alerts by level
const alertsByLevel = allAlerts.reduce((acc, alert) => {
  acc[alert.level] = (acc[alert.level] || 0) + 1;
  return acc;
}, {} as Record<string, number>);

console.log("Alerts by level:", alertsByLevel);

// Clear alerts
monitor.clearAlerts();
console.log(`Alerts after clearing: ${monitor.getAlerts().length}`);
console.log("");

// Example 8: Kill Switch Reset
console.log("=== Example 8: Kill Switch Reset ===");
console.log(`Kill switch active before reset: ${monitor.isKillSwitchActive()}`);

// In production, this should only be done with proper authorization
monitor.resetKillSwitch();

console.log(`Kill switch active after reset: ${monitor.isKillSwitchActive()}`);
console.log("⚠️  WARNING: Kill switch reset should only be done with proper authorization!");
console.log("");

console.log("=== Examples Complete ===");
