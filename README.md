# fieldcostcheck-mcp

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-usoftglobal-fieldcostcheck-mcp-6feca042/badge.svg)](https://www.tensorblock.co/mcp/servers/github-usoftglobal-fieldcostcheck-mcp-6feca042)

Open-source, zero-dependency **CLI & Model Context Protocol (MCP) server** for comparing true 12-month and 36-month Total Cost of Ownership (TCO) across **12 audited US Field Service Management (FSM) platforms** for HVAC, plumbing, electrical, roofing, lawn care, pest control, cleaning, and handyman contractors.

Powered by the deterministic 7-dimension TCO dataset from **[FieldCostCheck.com](https://fieldcostcheck.com/)** — including published seat buckets, ghost seats, credit card & uncapped ACH processing fees, modular add-ons (VoIP, OBD-II GPS, AI receptionist, marketing), iOS-only hardware warnings, and enterprise onboarding estimates.

## Covered FSM Platforms (12 Vendors)

| Vendor | Billing Model | ACH Fee Rule | Deep Dive |
| :--- | :--- | :--- | :--- |
| **Jobber** | Seat buckets (1/5/10/15u) | 1.0% uncapped | [fieldcostcheck.com/vendors](https://fieldcostcheck.com/vendors) |
| **Housecall Pro** | Seat buckets (1/5/8u) | 1.0% ($5 cap) | [fieldcostcheck.com/compare](https://fieldcostcheck.com/compare) |
| **ServiceTitan** | Per-tech enterprise quote | Custom / quote | [fieldcostcheck.com/calculators](https://fieldcostcheck.com/calculators) |
| **Workiz** | Quote + 12-mo lock-in | 1.0% uncapped | [fieldcostcheck.com/vendors](https://fieldcostcheck.com/vendors) |
| **Service Fusion** | Flat unlimited users | Variable / Stripe | [fieldcostcheck.com/vendors](https://fieldcostcheck.com/vendors) |
| **GorillaDesk** | Per route (free office) | 0.8% ($5 Stripe cap) | [fieldcostcheck.com/vendors](https://fieldcostcheck.com/vendors) |
| **ServiceM8** | Per job (unlimited users, iOS-only) | 0.8% ($5 Stripe cap) | [fieldcostcheck.com/vendors](https://fieldcostcheck.com/vendors) |
| **FieldPulse** | Linear per seat | Variable | [fieldcostcheck.com/vendors](https://fieldcostcheck.com/vendors) |
| **Kickserv** | Seat buckets | Variable | [fieldcostcheck.com/vendors](https://fieldcostcheck.com/vendors) |
| **Yardbook** | Free +1% card vs $34.99 Business | 0.8% ($5 Stripe cap) | [fieldcostcheck.com/vendors](https://fieldcostcheck.com/vendors) |
| **Tradify** | Linear per seat | 0.8% ($5 Stripe cap) | [fieldcostcheck.com/vendors](https://fieldcostcheck.com/vendors) |
| **Markate** | Base + $5/extra user + modular | 0.8% ($5 Stripe cap) | [fieldcostcheck.com/vendors](https://fieldcostcheck.com/vendors) |

## Quick Start (CLI)

Requires Node.js >= 20. Zero external runtime dependencies.

```bash
# Compare all 12 FSM platforms for a 5-person HVAC crew (3 techs + 2 office)
npx fieldcostcheck-mcp compare --trade hvac --techs 3 --office 2 --card-vol 36000 --ach-vol 9000

# Audit a single vendor with machine-readable JSON output
npx fieldcostcheck-mcp calc --vendor jobber --techs 4 --office 1 --ach-vol 24000 --ach-invoice 12000 --json

# Calculate upgrade breakeven revenue from Jobber to ServiceTitan
npx fieldcostcheck-mcp breakeven --from jobber --to servicetitan --techs 12 --office 3 --margin 45

# List all 12 audited FSM vendors and rate cards
npx fieldcostcheck-mcp vendors --trade plumbing
```

## MCP Server Configuration

Add to **Claude Desktop**, **Cursor**, **Windsurf**, or any MCP-compatible client:

```json
{
  "mcpServers": {
    "fieldcostcheck": {
      "command": "npx",
      "args": ["-y", "fieldcostcheck-mcp"]
    }
  }
}
```

### Exposed MCP Tools

1. **`calculate_fsm_tco`** — 12-month & 36-month all-in TCO for a single vendor (base software, ghost seats, card/ACH fees, modular add-ons, onboarding, and hidden-fee warnings).
2. **`compare_fsm_vendors`** — Rank all 12 (or a selected subset of) US FSM platforms by true Year-1 or 3-Year all-in cost.
3. **`calculate_upgrade_breakeven`** — Required incremental annual revenue and billable tech hours/month saved to justify upgrading between two FSM platforms.
4. **`list_fsm_vendors`** — List all 12 audited vendors with billing models, card/ACH rates, contract terms, and trade fit.

## Interactive Web Calculators & Methodology

- Full interactive FSM TCO calculator: [https://fieldcostcheck.com/](https://fieldcostcheck.com/)
- Head-to-head comparison matrix: [https://fieldcostcheck.com/compare](https://fieldcostcheck.com/compare)
- Trade benchmarks (HVAC, Plumbing, Electrical, Roofing, Lawn Care, Pest Control): [https://fieldcostcheck.com/trades](https://fieldcostcheck.com/trades)
- Audit methodology & verification notes: [https://fieldcostcheck.com/methodology](https://fieldcostcheck.com/methodology)

## License

MIT © 2026 [FieldCostCheck](https://fieldcostcheck.com/)
