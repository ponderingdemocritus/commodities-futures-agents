/**
 * CFTC Compliance Agent - Usage Examples
 *
 * This file demonstrates how to use the CFTC Compliance Agent's entrypoints
 * for various compliance tasks.
 */

// Example 1: Check Position Limits
async function checkPositionLimitsExample() {
  const response = await fetch('http://localhost:3000/entrypoints/check-position-limits/invoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: {
        contractType: 'crude-oil',
        positions: [
          {
            accountId: 'ACC-001',
            longPosition: 8500,
            shortPosition: 0,
            tradingMonth: '2026-03',
          },
        ],
        exchangeCode: 'NYMEX',
      },
    }),
  });

  const result = await response.json();
  console.log('Position Limits Check:', JSON.stringify(result, null, 2));
}

// Example 2: Generate CFTC Report
async function generateReportExample() {
  const response = await fetch('http://localhost:3000/entrypoints/generate-cftc-report/invoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: {
        reportType: 'regulation-4.7',
        poolData: {
          poolName: 'Commodities Fund I',
          poolId: 'POOL-001',
          reportingPeriod: {
            startDate: '2026-01-01',
            endDate: '2026-01-31',
          },
          positions: [
            {
              contractType: 'crude-oil',
              longPosition: 500,
              shortPosition: 200,
              notionalValue: 15000000,
            },
          ],
          investors: [
            {
              investorId: 'INV-001',
              investmentAmount: 5000000,
              qepStatus: true,
            },
          ],
        },
      },
    }),
  });

  const result = await response.json();
  console.log('CFTC Report:', JSON.stringify(result, null, 2));
}

// Example 3: Validate QEP Status
async function validateQEPExample() {
  const response = await fetch('http://localhost:3000/entrypoints/validate-qep-status/invoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: {
        investorId: 'INV-001',
        financials: {
          securitiesValue: 5000000,
          marginDeposits: 0,
        },
      },
    }),
  });

  const result = await response.json();
  console.log('QEP Validation:', JSON.stringify(result, null, 2));
}

// Example 4: Check Large Trader Status
async function checkLargeTraderExample() {
  const response = await fetch('http://localhost:3000/entrypoints/check-large-trader-status/invoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: {
        traderId: 'TRADER-001',
        positions: [
          {
            contractType: 'crude-oil',
            netPosition: 300,
            exchange: 'NYMEX',
          },
        ],
      },
    }),
  });

  const result = await response.json();
  console.log('Large Trader Status:', JSON.stringify(result, null, 2));
}

// Example 5: Compliance Health Check
async function healthCheckExample() {
  const response = await fetch('http://localhost:3000/entrypoints/compliance-health-check/invoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: {
        entityId: 'CPO-001',
        entityType: 'cpo',
        checkAreas: ['position-limits', 'reporting', 'qep-validation'],
      },
    }),
  });

  const result = await response.json();
  console.log('Health Check:', JSON.stringify(result, null, 2));
}

// Run all examples (uncomment to use)
// async function runAllExamples() {
//   await checkPositionLimitsExample();
//   await generateReportExample();
//   await validateQEPExample();
//   await checkLargeTraderExample();
//   await healthCheckExample();
// }

// runAllExamples().catch(console.error);

export {
  checkPositionLimitsExample,
  generateReportExample,
  validateQEPExample,
  checkLargeTraderExample,
  healthCheckExample,
};
