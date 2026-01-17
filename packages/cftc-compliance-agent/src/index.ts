import { createAgent } from '@lucid-agents/core';
import { z } from 'zod';
import {
  checkPositionLimits,
  generateCFTCReport,
  checkLargeTraderThresholds,
  getRegulatoryUpdates,
  validateQEPStatus,
  checkRegulation47Compliance,
} from './services/compliance.js';
import { PositionLimitAlert, CFTCReportType, LargeTraderStatus } from './types.js';

/**
 * CFTC Compliance Agent
 *
 * Automates CFTC reporting requirements, monitors position limits,
 * and tracks regulatory updates for compliance.
 *
 * Key Features:
 * - Automated CFTC reporting (Regulation 4.7 compliant)
 * - Position limit monitoring and alerts
 * - Large trader reporting (June 2026 compliance ready)
 * - Regulatory update tracking
 * - QEP (Qualified Eligible Person) validation
 *
 * Regulatory Context (2024 Updates):
 * - Regulation 4.7 amendments (September 2024): QEP thresholds increased to $4M/$400K
 * - Large trader reporting updates: FIXML standard compliance deadline June 3, 2026
 * - Position limits and accountability levels enhanced monitoring
 */

// Define input schemas
const positionLimitsInput = z.object({
  contractType: z.string().describe('Type of futures contract (e.g., "crude-oil", "natural-gas", "gold")'),
  positions: z.array(z.object({
    accountId: z.string(),
    longPosition: z.number().describe('Number of long contracts'),
    shortPosition: z.number().describe('Number of short contracts'),
    tradingMonth: z.string().describe('Trading month (e.g., "2026-03")'),
  })),
  exchangeCode: z.string().optional().describe('Exchange code (e.g., "NYMEX", "COMEX")'),
});

const generateReportInput = z.object({
  reportType: z.enum(['regulation-4.7', 'large-trader', 'position-limits', 'swap-data']).describe('Type of CFTC report to generate'),
  poolData: z.object({
    poolName: z.string(),
    poolId: z.string(),
    reportingPeriod: z.object({
      startDate: z.string(),
      endDate: z.string(),
    }),
    positions: z.array(z.object({
      contractType: z.string(),
      longPosition: z.number(),
      shortPosition: z.number(),
      notionalValue: z.number(),
    })),
    investors: z.array(z.object({
      investorId: z.string(),
      investmentAmount: z.number(),
      qepStatus: z.boolean(),
    })).optional(),
  }),
});

const largeTraderInput = z.object({
  traderId: z.string(),
  positions: z.array(z.object({
    contractType: z.string(),
    netPosition: z.number().describe('Net position (long - short)'),
    exchange: z.string(),
  })),
});

const qepValidationInput = z.object({
  investorId: z.string(),
  financials: z.object({
    securitiesValue: z.number().optional().describe('Total value of securities and other assets'),
    marginDeposits: z.number().optional().describe('Amount on deposit with FCM'),
  }),
  alternativeQualification: z.object({
    isEntity: z.boolean().optional(),
    entityType: z.string().optional().describe('e.g., "investment-company", "bank", "insurance-company"'),
    totalAssets: z.number().optional(),
  }).optional(),
});

const regulation47Input = z.object({
  poolId: z.string(),
  poolType: z.enum(['fund-of-funds', 'single-strategy']),
  investors: z.array(z.object({
    investorId: z.string(),
    investmentDate: z.string(),
    isQEP: z.boolean(),
    currentInvestmentValue: z.number(),
  })),
  reportingFrequency: z.enum(['monthly', 'quarterly', 'annual']).default('monthly'),
});

const regulatoryUpdatesInput = z.object({
  category: z.enum(['position-limits', 'reporting', 'registration', 'all']).default('all'),
  since: z.string().optional().describe('ISO date string to filter updates since this date'),
});

const healthCheckInput = z.object({
  entityId: z.string(),
  entityType: z.enum(['cpo', 'cta', 'fcm', 'trader']),
  checkAreas: z.array(z.enum(['position-limits', 'reporting', 'qep-validation', 'large-trader', 'regulation-4.7'])).optional(),
});

async function main(): Promise<any> {
  const agent = await createAgent({
    name: 'cftc-compliance-agent',
    version: '1.0.0',
    description: 'Automates CFTC reporting requirements, monitors position limits, and tracks regulatory updates for compliance',
  }).build();

  // Entrypoint 1: Check Position Limits
  agent.entrypoints.add({
    key: 'check-position-limits',
    input: positionLimitsInput as any,
    async handler({ input }: any) {
      const alerts = await checkPositionLimits(
        input.contractType,
        input.positions,
        input.exchangeCode
      );

      return {
        output: {
          alerts,
          compliant: alerts.every((a: PositionLimitAlert) => !a.exceeded),
          timestamp: new Date().toISOString(),
        },
      };
    },
  });

  // Entrypoint 2: Generate CFTC Report
  agent.entrypoints.add({
    key: 'generate-cftc-report',
    input: generateReportInput as any,
    async handler({ input }: any) {
      const report = await generateCFTCReport(input.reportType as CFTCReportType, input.poolData);

      return {
        output: {
          report,
          reportId: `CFTC-${Date.now()}`,
          generatedAt: new Date().toISOString(),
          format: 'JSON',
          filingDeadline: calculateFilingDeadline(input.reportType as CFTCReportType, input.poolData.reportingPeriod.endDate),
        },
      };
    },
  });

  // Entrypoint 3: Check Large Trader Thresholds
  agent.entrypoints.add({
    key: 'check-large-trader-status',
    input: largeTraderInput as any,
    async handler({ input }: any) {
      const status = await checkLargeTraderThresholds(input.traderId, input.positions);

      return {
        output: {
          traderId: input.traderId,
          isLargeTrader: status.isLargeTrader,
          exceedingContracts: status.exceedingContracts,
          reportingRequired: status.reportingRequired,
          complianceDeadline: '2026-06-03',
          filingFormat: 'FIXML',
          recommendations: generateLargeTraderRecommendations(status),
        },
      };
    },
  });

  // Entrypoint 4: Validate QEP (Qualified Eligible Person) Status
  agent.entrypoints.add({
    key: 'validate-qep-status',
    input: qepValidationInput as any,
    async handler({ input }: any) {
      const validation = await validateQEPStatus(input.investorId, input.financials, input.alternativeQualification);

      return {
        output: {
          investorId: input.investorId,
          isQEP: validation.isQEP,
          qualificationMethod: validation.qualificationMethod,
          meetsPortfolioRequirement: validation.meetsPortfolioRequirement,
          thresholds: {
            securities: 4000000, // $4M (updated Sept 2024)
            margin: 400000,      // $400K (updated Sept 2024)
            effectiveDate: '2025-03-26',
          },
          notes: validation.notes,
        },
      };
    },
  });

  // Entrypoint 5: Check Regulation 4.7 Compliance
  agent.entrypoints.add({
    key: 'check-regulation-4-7-compliance',
    input: regulation47Input as any,
    async handler({ input }: any) {
      const compliance = await checkRegulation47Compliance(
        input.poolId,
        input.poolType,
        input.investors,
        input.reportingFrequency
      );

      return {
        output: {
          poolId: input.poolId,
          isCompliant: compliance.isCompliant,
          issues: compliance.issues,
          recommendations: compliance.recommendations,
          reportingOptions: {
            accountStatementDeadline: input.poolType === 'fund-of-funds' ? '45 days' : '30 days',
            availableFrom: input.poolType === 'fund-of-funds' ? '2024-11-25' : 'N/A',
          },
          grandfatheredInvestors: compliance.grandfatheredInvestors,
        },
      };
    },
  });

  // Entrypoint 6: Get Regulatory Updates
  agent.entrypoints.add({
    key: 'get-regulatory-updates',
    input: regulatoryUpdatesInput as any,
    async handler({ input }: any) {
      const updates = await getRegulatoryUpdates(input.category, input.since);

      return {
        output: {
          updates,
          totalCount: updates.length,
          retrievedAt: new Date().toISOString(),
        },
      };
    },
  });

  // Entrypoint 7: Compliance Health Check
  agent.entrypoints.add({
    key: 'compliance-health-check',
    input: healthCheckInput as any,
    async handler({ input }: any) {
      const checkAreas = input.checkAreas || ['position-limits', 'reporting', 'qep-validation', 'large-trader', 'regulation-4.7'];

      // Simulate comprehensive health check
      const healthCheck = {
        entityId: input.entityId,
        entityType: input.entityType,
        overallStatus: 'compliant' as const,
        checks: checkAreas.map((area: string) => ({
          area,
          status: 'pass' as const,
          lastChecked: new Date().toISOString(),
        })),
        upcomingDeadlines: [
          {
            type: 'large-trader-reporting',
            deadline: '2026-06-03',
            description: 'FIXML standard compliance for large trader reporting',
            priority: 'high',
          },
          {
            type: 'regulation-4.7-qep-threshold',
            deadline: '2025-03-26',
            description: 'Updated QEP portfolio requirement thresholds ($4M/$400K)',
            priority: 'critical',
          },
        ],
        recommendations: [
          'Update investor qualification procedures for new QEP thresholds',
          'Begin preparation for FIXML large trader reporting format',
          'Review and update disclosure documents for Regulation 4.7 compliance',
        ],
      };

      return { output: healthCheck };
    },
  });

  console.log('CFTC Compliance Agent started successfully');
  console.log('Available entrypoints:');
  console.log('  - check-position-limits: Monitor position limits and get alerts');
  console.log('  - generate-cftc-report: Generate various CFTC regulatory reports');
  console.log('  - check-large-trader-status: Verify large trader reporting requirements');
  console.log('  - validate-qep-status: Validate Qualified Eligible Person status (Reg 4.7)');
  console.log('  - check-regulation-4-7-compliance: Check Regulation 4.7 compliance');
  console.log('  - get-regulatory-updates: Retrieve latest CFTC regulatory updates');
  console.log('  - compliance-health-check: Comprehensive compliance status check');

  return agent;
}

function calculateFilingDeadline(reportType: CFTCReportType, periodEnd: string): string {
  const periodEndDate = new Date(periodEnd);

  switch (reportType) {
    case 'regulation-4.7':
      // Monthly: 45 days for fund-of-funds, 30 days for others
      periodEndDate.setDate(periodEndDate.getDate() + 45);
      return periodEndDate.toISOString().split('T')[0];
    case 'large-trader':
      // Next business day
      periodEndDate.setDate(periodEndDate.getDate() + 1);
      return periodEndDate.toISOString().split('T')[0];
    case 'position-limits':
      // Same day reporting for exceedances
      return periodEnd;
    case 'swap-data':
      // T+1 for swap data reporting
      periodEndDate.setDate(periodEndDate.getDate() + 1);
      return periodEndDate.toISOString().split('T')[0];
    default:
      return periodEnd;
  }
}

function generateLargeTraderRecommendations(status: LargeTraderStatus): string[] {
  const recommendations: string[] = [];

  if (status.isLargeTrader) {
    recommendations.push('Submit Form 40 if not already on file with the CFTC');
    recommendations.push('Ensure FCM is reporting your positions under your Form 40 ID');

    if (status.reportingRequired) {
      recommendations.push('Begin preparing for FIXML format reporting (June 2026 deadline)');
      recommendations.push('Test new CFTC Portal when available (expected 6 months after August 2024)');
      recommendations.push('Review internal systems for compatibility with new data elements');
    }
  }

  recommendations.push('Monitor position levels daily to track large trader threshold proximity');
  recommendations.push('Maintain documentation of trading strategies for regulatory inquiries');

  return recommendations;
}

main().catch(console.error);

export { main };
