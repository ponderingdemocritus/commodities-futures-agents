/**
 * Example usage of the Spread Scout Agent
 */

import { entrypoint } from './src/index.js';

async function main() {
  console.log('🔍 Spread Scout Agent - Example Usage\n');

  // Example 1: Find all opportunities
  console.log('Example 1: All Opportunities');
  console.log('═'.repeat(60));
  const allResults = await entrypoint({});
  console.log(`Total opportunities found: ${allResults.summary.totalOpportunities}`);
  console.log(`Highest profit potential: $${allResults.summary.highestProfit.toFixed(2)}`);
  console.log(`Lowest margin requirement: ${allResults.summary.lowestMargin.toFixed(2)}%`);
  console.log(`Recommended trades: ${allResults.summary.recommendedTrades}\n`);

  // Example 2: Energy commodities only
  console.log('Example 2: Energy Commodities (Crude Oil, Natural Gas)');
  console.log('═'.repeat(60));
  const energyResults = await entrypoint({
    commodities: ['CL', 'NG'],
    minProfitThreshold: 0.005,
    maxMarginPercentage: 0.10
  });
  console.log(`Energy opportunities: ${energyResults.opportunities.length}`);
  if (energyResults.opportunities.length > 0) {
    const top = energyResults.opportunities[0];
    console.log(`\nTop Opportunity:`);
    console.log(`  ${top.description}`);
    console.log(`  Profit Potential: $${top.profitPotential.toFixed(2)}`);
    console.log(`  Margin Required: $${top.marginRequirement.toFixed(2)} (${top.marginPercentage.toFixed(2)}%)`);
    console.log(`  Confidence: ${(top.confidence * 100).toFixed(1)}%\n`);
  }

  // Example 3: Calendar spreads only
  console.log('Example 3: Calendar Spreads');
  console.log('═'.repeat(60));
  const calendarResults = await entrypoint({
    includeCalendarSpreads: true,
    includeArbitrage: false,
    includeInterCommoditySpreads: false
  });
  console.log(`Calendar spreads found: ${calendarResults.calendarSpreads.length}`);
  calendarResults.calendarSpreads.slice(0, 3).forEach((spread, idx) => {
    console.log(`\n${idx + 1}. ${spread.commodity} (${spread.exchange})`);
    console.log(`   ${spread.nearMonth} → ${spread.farMonth}`);
    console.log(`   Type: ${spread.spreadType.toUpperCase()}`);
    console.log(`   Spread: $${spread.spread.toFixed(2)}`);
    console.log(`   Profit: $${spread.profitPotential.toFixed(2)}`);
    console.log(`   Action: ${spread.recommendedAction.replace('_', ' ').toUpperCase()}`);
  });
  console.log();

  // Example 4: Inter-commodity spreads
  console.log('Example 4: Inter-Commodity Spreads');
  console.log('═'.repeat(60));
  const interResults = await entrypoint({
    includeCalendarSpreads: false,
    includeArbitrage: false,
    includeInterCommoditySpreads: true
  });
  console.log(`Inter-commodity spreads found: ${interResults.interCommoditySpreads.length}`);
  interResults.interCommoditySpreads.forEach((spread, idx) => {
    console.log(`\n${idx + 1}. ${spread.commodity1}/${spread.commodity2} Spread`);
    console.log(`   Exchange: ${spread.exchange}`);
    console.log(`   Current Ratio: ${spread.ratio.toFixed(2)}`);
    console.log(`   Historical Ratio: ${spread.historicalRatio.toFixed(2)}`);
    console.log(`   Deviation: ${spread.deviation.toFixed(2)}%`);
    console.log(`   Signal: ${spread.signal.toUpperCase()}`);
    console.log(`   Profit: $${spread.profitPotential.toFixed(2)}`);
  });
  console.log();

  // Example 5: High-confidence trades only
  console.log('Example 5: High-Confidence Trades (>60%)');
  console.log('═'.repeat(60));
  const highConfidenceResults = await entrypoint({});
  const highConfidence = highConfidenceResults.opportunities.filter(
    opp => opp.confidence >= 0.6
  );
  console.log(`High-confidence opportunities: ${highConfidence.length}`);
  highConfidence.slice(0, 5).forEach((opp, idx) => {
    console.log(`\n${idx + 1}. ${opp.type.toUpperCase()} SPREAD`);
    console.log(`   ${opp.description}`);
    console.log(`   Confidence: ${(opp.confidence * 100).toFixed(1)}%`);
    console.log(`   Profit: $${opp.profitPotential.toFixed(2)}`);
    console.log(`   Margin: ${opp.marginPercentage.toFixed(2)}%`);
    console.log(`   Legs:`);
    opp.legs.forEach(leg => {
      console.log(`     - ${leg.action.toUpperCase()} ${leg.symbol} @ ${leg.exchange}: $${leg.price}${leg.contractMonth ? ` (${leg.contractMonth})` : ''}`);
    });
  });
  console.log();

  // Example 6: Arbitrage opportunities
  console.log('Example 6: Cross-Exchange Arbitrage');
  console.log('═'.repeat(60));
  const arbResults = await entrypoint({
    includeArbitrage: true,
    includeCalendarSpreads: false,
    includeInterCommoditySpreads: false,
    minProfitThreshold: 0.001
  });
  console.log(`Arbitrage opportunities: ${arbResults.arbitrageOpportunities.length}`);
  arbResults.arbitrageOpportunities.slice(0, 3).forEach((arb, idx) => {
    console.log(`\n${idx + 1}. ${arb.commodity}`);
    console.log(`   Buy: ${arb.buyExchange} @ $${arb.buyPrice.toFixed(2)}`);
    console.log(`   Sell: ${arb.sellExchange} @ $${arb.sellPrice.toFixed(2)}`);
    console.log(`   Difference: $${arb.priceDifference.toFixed(2)} (${arb.profitPercentage.toFixed(2)}%)`);
    console.log(`   Est. Profit: $${arb.estimatedProfit.toFixed(2)}`);
    console.log(`   Signal: ${arb.executionSignal.toUpperCase()}`);
  });
  console.log();

  console.log('✅ Examples complete!\n');
}

main().catch(console.error);
