# CFTC Compliance Agent

Automates CFTC (Commodity Futures Trading Commission) reporting requirements, monitors position limits, and tracks regulatory updates for compliance. Built on the Lucid Agents framework for production-ready agentic commerce.

## Overview

This agent helps commodity pool operators (CPOs), commodity trading advisors (CTAs), futures commission merchants (FCMs), and traders maintain compliance with CFTC regulations, particularly focusing on recent 2024 regulatory updates.

## Key Features

### 1. Automated CFTC Reporting
- **Regulation 4.7 Reports**: Automated generation of regulatory reports for pools operated under Regulation 4.7
- **Large Trader Reports**: FIXML-compliant reporting for large trader positions (June 2026 deadline ready)
- **Position Limits Reports**: Track and report position limit compliance
- **Swap Data Reports**: Generate swap data reporting documentation

### 2. Position Limit Monitoring
- Real-time position limit checks against federal and exchange limits
- Accountability level monitoring
- Early warning alerts at 80% of limits
- Support for major commodity contracts (energy, metals, agriculture, crypto)

### 3. Large Trader Reporting
- Automatic threshold detection for large trader status
- FIXML format preparation (compliant with June 2026 requirements)
- Form 40 filing recommendations
- Multi-contract position tracking

### 4. QEP Validation
- Validate Qualified Eligible Person (QEP) status per updated Regulation 4.7
- New thresholds: $4M securities/$400K margin (effective March 26, 2025)
- Proportional combination calculations
- Entity qualification validation
- Grandfathering support for existing investors

### 5. Regulatory Update Tracking
- Monitor latest CFTC rule changes
- Categorized updates (position limits, reporting, registration)
- Compliance deadline tracking
- Impact level assessment

### 6. Compliance Health Checks
- Comprehensive compliance status across multiple regulatory areas
- Upcoming deadline notifications
- Actionable recommendations

## Regulatory Context (2024 Updates)

### Regulation 4.7 Amendments (September 2024)
- **QEP Thresholds Doubled**: Portfolio requirements increased from $2M/$200K to $4M/$400K
- **Compliance Deadline**: March 26, 2025
- **Grandfathering**: Existing investors can remain but cannot add funds without meeting new thresholds
- **Fund-of-Funds Relief**: Monthly account statements can be distributed within 45 days (effective November 25, 2024)

### Large Trader Reporting Updates
- **FIXML Standard**: Replaces 80-character submission format
- **Compliance Deadline**: June 3, 2026
- **New Data Elements**: Dozens of additional reporting fields required
- **CFTC Portal**: Testing available approximately 6 months after August 2024

### Position Limits
- Enhanced monitoring capabilities across all exchanges
- Federal limits take precedence over exchange limits for core reference contracts
- Position accountability levels for early intervention

## Installation

```bash
cd /path/to/commodities-futures-agents/packages/cftc-compliance-agent
bun install
```

## Development

```bash
# Run in development mode with hot reload
bun run dev

# Build for production
bun run build

# Run tests
bun test

# Type checking
bun run type-check
```

## Usage

### Starting the Agent

```bash
bun run dev
```

The agent will start an HTTP server with the following entrypoints:

### Entrypoints

#### 1. Check Position Limits

Monitor position limits and receive alerts for limit breaches.

```bash
curl -X POST http://localhost:3000/entrypoints/check-position-limits/invoke \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "contractType": "crude-oil",
      "positions": [
        {
          "accountId": "ACC-001",
          "longPosition": 8500,
          "shortPosition": 0,
          "tradingMonth": "2026-03"
        }
      ],
      "exchangeCode": "NYMEX"
    }
  }'
```

**Response:**
```json
{
  "output": {
    "alerts": [
      {
        "accountId": "ACC-001",
        "contractType": "crude-oil",
        "limitType": "federal",
        "limit": 10000,
        "currentPosition": 8500,
        "exceeded": false,
        "severity": "info",
        "message": "Approaching federal position limit for crude-oil. Net position: 8500 (85% of limit)"
      }
    ],
    "compliant": true,
    "timestamp": "2026-01-17T10:30:00.000Z"
  }
}
```

#### 2. Generate CFTC Report

Generate regulatory reports for various CFTC requirements.

```bash
curl -X POST http://localhost:3000/entrypoints/generate-cftc-report/invoke \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "reportType": "regulation-4.7",
      "poolData": {
        "poolName": "Commodities Fund I",
        "poolId": "POOL-001",
        "reportingPeriod": {
          "startDate": "2026-01-01",
          "endDate": "2026-01-31"
        },
        "positions": [
          {
            "contractType": "crude-oil",
            "longPosition": 500,
            "shortPosition": 200,
            "notionalValue": 15000000
          }
        ],
        "investors": [
          {
            "investorId": "INV-001",
            "investmentAmount": 5000000,
            "qepStatus": true
          }
        ]
      }
    }
  }'
```

#### 3. Check Large Trader Status

Determine if positions exceed large trader reporting thresholds.

```bash
curl -X POST http://localhost:3000/entrypoints/check-large-trader-status/invoke \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "traderId": "TRADER-001",
      "positions": [
        {
          "contractType": "crude-oil",
          "netPosition": 300,
          "exchange": "NYMEX"
        }
      ]
    }
  }'
```

#### 4. Validate QEP Status

Verify if an investor meets Qualified Eligible Person requirements.

```bash
curl -X POST http://localhost:3000/entrypoints/validate-qep-status/invoke \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "investorId": "INV-001",
      "financials": {
        "securitiesValue": 5000000,
        "marginDeposits": 0
      }
    }
  }'
```

**Response:**
```json
{
  "output": {
    "investorId": "INV-001",
    "isQEP": true,
    "qualificationMethod": "portfolio-requirement",
    "meetsPortfolioRequirement": true,
    "thresholds": {
      "securities": 4000000,
      "margin": 400000,
      "effectiveDate": "2025-03-26"
    },
    "notes": [
      "Meets securities/assets threshold: $5,000,000 >= $4,000,000"
    ]
  }
}
```

#### 5. Check Regulation 4.7 Compliance

Verify pool compliance with Regulation 4.7 requirements.

```bash
curl -X POST http://localhost:3000/entrypoints/check-regulation-4-7-compliance/invoke \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "poolId": "POOL-001",
      "poolType": "fund-of-funds",
      "investors": [
        {
          "investorId": "INV-001",
          "investmentDate": "2024-01-01",
          "isQEP": false,
          "currentInvestmentValue": 2000000
        }
      ],
      "reportingFrequency": "monthly"
    }
  }'
```

#### 6. Get Regulatory Updates

Retrieve latest CFTC regulatory changes and updates.

```bash
curl -X POST http://localhost:3000/entrypoints/get-regulatory-updates/invoke \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "category": "all",
      "since": "2024-01-01"
    }
  }'
```

#### 7. Compliance Health Check

Get a comprehensive compliance status report.

```bash
curl -X POST http://localhost:3000/entrypoints/compliance-health-check/invoke \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "entityId": "CPO-001",
      "entityType": "cpo",
      "checkAreas": ["position-limits", "reporting", "qep-validation", "large-trader", "regulation-4.7"]
    }
  }'
```

## Supported Contracts

### Energy
- Crude Oil (NYMEX)
- Natural Gas (NYMEX)

### Metals
- Gold (COMEX)
- Silver (COMEX)
- Copper (COMEX)

### Agriculture
- Corn (CBOT)
- Wheat (CBOT)
- Soybeans (CBOT)

### Cryptocurrency Futures
- Bitcoin (CME)
- Ethereum (CME)

## Position Limits Reference

| Contract | Federal Limit | Accountability Level |
|----------|--------------|---------------------|
| Crude Oil | 10,000 | 15,000 |
| Natural Gas | 12,000 | 18,000 |
| Gold | 6,000 | 9,000 |
| Silver | 5,000 | 7,500 |
| Corn | 13,200 | 22,000 |
| Wheat | 6,500 | 11,000 |
| Soybeans | 15,000 | 25,000 |
| Bitcoin | 2,000 | 4,000 |
| Ethereum | 5,000 | 10,000 |

*Note: These limits are subject to change. Always refer to official CFTC and exchange publications.*

## Large Trader Thresholds

| Contract | Reporting Threshold |
|----------|-------------------|
| Crude Oil | 250 contracts |
| Natural Gas | 300 contracts |
| Gold | 150 contracts |
| Silver | 150 contracts |
| Corn | 600 contracts |
| Wheat | 600 contracts |
| Soybeans | 600 contracts |
| Bitcoin | 25 contracts |
| Ethereum | 100 contracts |

## Compliance Deadlines

- **March 26, 2025**: Updated QEP thresholds ($4M/$400K) become effective
- **June 3, 2026**: FIXML large trader reporting compliance deadline
- **November 25, 2024**: Fund-of-funds monthly reporting relief available

## Testing

The agent includes comprehensive test coverage:

```bash
bun test
```

### Test Coverage
- Position limit detection and alerts
- CFTC report generation for all report types
- Large trader threshold identification
- QEP validation (portfolio requirement and entity qualification)
- Regulation 4.7 compliance checks
- Grandfathering logic for existing investors
- Regulatory update filtering and sorting

## Production Deployment

### Build

```bash
bun run build
```

### Run

```bash
bun run start
```

### Environment Variables

No environment variables required for basic operation. For production use, consider:

- `PORT`: HTTP server port (default: 3000)
- `CFTC_API_KEY`: If integrating with CFTC data feeds
- `LOG_LEVEL`: Logging verbosity

## Architecture

Built on the Lucid Agents framework:

- **Core**: `@lucid-agents/core` - Protocol-agnostic agent runtime
- **HTTP**: `@lucid-agents/hono` - Lightweight HTTP server
- **Validation**: `zod` - Runtime type validation for inputs/outputs

## API Reference

All entrypoints follow the Lucid Agents standard:

```typescript
POST /entrypoints/{entrypoint-key}/invoke
Content-Type: application/json

{
  "input": {
    // Entrypoint-specific input schema
  }
}
```

View the agent manifest at:
```bash
curl http://localhost:3000/.well-known/agent.json
```

## Resources

### CFTC Official Sources
- [Regulation 4.7 Amendments](https://www.cftc.gov/PressRoom/PressReleases/8965-24)
- [Large Trader Reporting Requirements](https://www.federalregister.gov/documents/2024/06/03/2024-11798/large-trader-reporting-requirements)
- [Position Limits Guidance](https://www.cftc.gov/IndustryOversight/MarketSurveillance/index.htm)

### Legal Analysis
- [Sidley Austin - Regulation 4.7 Analysis](https://www.sidley.com/en/insights/newsupdates/2024/09/cftc-adopts-amendments-to-regulation-4-7)
- [Morrison Foerster - CPO/CTA Exemptions](https://www.mofo.com/resources/insights/241021-cftc-finalizes-amendments-to-exemptions)
- [Steptoe - Large Trader Reporting](https://www.steptoe.com/en/news-publications/final-part-17-large-trader-reporting-rule-mandates-dozens-of-new-futures-and-options-related-data-elements-other-operational-updates.html)

## License

MIT

## Support

For issues or questions, please refer to the CFTC official guidance or consult with qualified legal and compliance professionals.

## Disclaimer

This agent is designed to assist with compliance monitoring and reporting. It does not constitute legal advice. Always consult with qualified legal and compliance professionals for regulatory matters. CFTC regulations are complex and subject to change - verify all information with official CFTC sources.
