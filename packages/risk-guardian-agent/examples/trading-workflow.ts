import { riskGuardianAgent } from '../src/index';

/**
 * Complete trading workflow example
 *
 * This demonstrates a full risk management workflow for entering a crude oil futures trade
 */
async function runTradingWorkflow() {
  console.log('=== Risk Guardian Agent - Trading Workflow Example ===\n');

  // Trading scenario
  const accountEquity = 100000;
  const baseRiskPercentage = 1.5;
  const entryPrice = 80;
  const supportLevel = 78.5;
  const targetPrice = 86;
  const currentATR = 3.0;
  const historicalATR = 2.5;
  const contractSize = 1000; // Crude oil contract multiplier

  console.log('Trade Setup:');
  console.log(`- Account Equity: $${accountEquity.toLocaleString()}`);
  console.log(`- Entry Price: $${entryPrice}`);
  console.log(`- Support Level: $${supportLevel}`);
  console.log(`- Target Price: $${targetPrice}`);
  console.log(`- Current ATR: ${currentATR}`);
  console.log(`- Historical ATR: ${historicalATR}\n`);

  // Step 1: Adjust for current volatility
  console.log('Step 1: Adjusting for Market Volatility');
  console.log('─'.repeat(50));

  const volatilityAdj = await riskGuardianAgent.entrypoints.adjustForVolatility({
    accountEquity,
    baseRiskPercentage,
    currentATR,
    historicalATRAverage: historicalATR,
    minRiskPercentage: 0.5,
    maxRiskPercentage: 2.5,
  });

  console.log(`Volatility Ratio: ${volatilityAdj.volatilityRatio.toFixed(2)}`);
  console.log(`Volatility State: ${volatilityAdj.volatilityState.toUpperCase()}`);
  console.log(`Base Risk: ${baseRiskPercentage}%`);
  console.log(`Adjusted Risk: ${volatilityAdj.adjustedRiskPercentage.toFixed(2)}%`);
  console.log(`Recommendation: ${volatilityAdj.recommendation}\n`);

  // Step 2: Calculate stop loss
  console.log('Step 2: Calculating Stop Loss');
  console.log('─'.repeat(50));

  const stopLoss = await riskGuardianAgent.entrypoints.calculateStopLoss({
    entryPrice,
    direction: 'long',
    supportLevel,
    atr: currentATR,
    atrMultiplier: 2,
    buffer: 0.01, // 1% buffer below support
  });

  console.log(`Recommended Stop Loss: $${stopLoss.recommendedStopLoss.toFixed(2)}`);
  console.log(`Stop Loss Distance: $${stopLoss.stopLossDistance.toFixed(2)}`);
  console.log(`Stop Loss %: ${stopLoss.stopLossPercentage.toFixed(2)}%`);
  console.log(`Method: ${stopLoss.method}`);
  console.log(`Reasoning: ${stopLoss.reasoning}\n`);

  // Step 3: Validate risk/reward
  console.log('Step 3: Validating Risk/Reward Ratio');
  console.log('─'.repeat(50));

  const riskReward = await riskGuardianAgent.entrypoints.validateRiskReward({
    entryPrice,
    stopLossPrice: stopLoss.recommendedStopLoss,
    targetPrice,
    direction: 'long',
    minimumRatio: 2,
  });

  console.log(`Risk Amount: $${riskReward.riskAmount.toFixed(2)} per contract`);
  console.log(`Reward Amount: $${riskReward.rewardAmount.toFixed(2)} per contract`);
  console.log(`Risk/Reward Ratio: ${riskReward.riskRewardRatio.toFixed(2)}:1`);
  console.log(`Trade Valid: ${riskReward.isValid ? '✓ YES' : '✗ NO'}`);
  console.log(`Recommendation: ${riskReward.recommendation}\n`);

  if (!riskReward.isValid) {
    console.log('❌ Trade rejected due to poor risk/reward ratio.\n');
    return;
  }

  // Step 4: Calculate position size
  console.log('Step 4: Calculating Position Size');
  console.log('─'.repeat(50));

  const positionSize = await riskGuardianAgent.entrypoints.calculatePositionSize({
    accountEquity,
    riskPercentage: volatilityAdj.adjustedRiskPercentage,
    entryPrice,
    stopLossPrice: stopLoss.recommendedStopLoss,
    contractSize,
  });

  console.log(`Recommended Contracts: ${positionSize.recommendedContracts}`);
  console.log(`Risk Amount: $${positionSize.riskAmount.toLocaleString()}`);
  console.log(`Risk Percentage: ${positionSize.riskPercentage.toFixed(2)}%`);
  console.log(`Position Value: $${positionSize.positionValue.toLocaleString()}`);

  if (positionSize.warnings && positionSize.warnings.length > 0) {
    console.log('\nWarnings:');
    positionSize.warnings.forEach(w => console.log(`⚠️  ${w}`));
  }

  console.log('\n');
  console.log('='.repeat(50));
  console.log('TRADE EXECUTION PLAN');
  console.log('='.repeat(50));
  console.log(`✓ Enter ${positionSize.recommendedContracts} contracts at $${entryPrice}`);
  console.log(`✓ Set stop loss at $${stopLoss.recommendedStopLoss.toFixed(2)}`);
  console.log(`✓ Set target at $${targetPrice}`);
  console.log(`✓ Maximum risk: $${positionSize.riskAmount.toLocaleString()} (${positionSize.riskPercentage.toFixed(2)}%)`);
  console.log(`✓ Potential reward: $${(riskReward.rewardAmount * positionSize.recommendedContracts * contractSize).toLocaleString()}`);
  console.log('='.repeat(50));

  // Step 5: Demonstrate position monitoring
  console.log('\n');
  console.log('Step 5: Position Monitoring (Simulated)');
  console.log('─'.repeat(50));

  // Simulate the position after entry
  const currentPrice = 81.5; // Price moved up

  const monitoring = await riskGuardianAgent.entrypoints.monitorPositions({
    accountEquity,
    maxDrawdownPercentage: 10,
    positions: [
      {
        id: 'CL-001',
        symbol: 'CL',
        direction: 'long',
        entryPrice,
        currentPrice,
        quantity: positionSize.recommendedContracts,
        stopLossPrice: stopLoss.recommendedStopLoss,
        targetPrice,
        contractSize,
      },
    ],
  });

  console.log(`Total Positions: ${monitoring.totalPositions}`);
  console.log(`Total Exposure: $${monitoring.totalExposure.toLocaleString()}`);
  console.log(`Unrealized P&L: $${monitoring.totalUnrealizedPnL.toLocaleString()}`);
  console.log(`Current Drawdown: ${monitoring.currentDrawdown.toFixed(2)}%`);

  if (monitoring.alerts.length > 0) {
    console.log('\nAlerts:');
    monitoring.alerts.forEach(alert => {
      const icon = alert.severity === 'critical' ? '🚨' : alert.severity === 'warning' ? '⚠️' : 'ℹ️';
      console.log(`${icon} [${alert.severity.toUpperCase()}] ${alert.message}`);
    });
  }

  if (monitoring.recommendations.length > 0) {
    console.log('\nRecommendations:');
    monitoring.recommendations.forEach(rec => console.log(`• ${rec}`));
  }

  console.log('\n');
}

// Run the workflow
runTradingWorkflow().catch(console.error);
