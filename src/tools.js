import {
  DEFAULT_AVG_TICKET_BY_TRADE,
  calculateAllVendors,
  calculateUpgradeBreakeven,
  calculateVendorTco,
  listFsmVendors,
} from "./engine.js";

const TRADE_ENUM = Object.keys(DEFAULT_AVG_TICKET_BY_TRADE);

const TEAM_INPUT_PROPERTIES = {
  trade: {
    type: "string",
    enum: TRADE_ENUM,
    description: "Home service trade (sets default average ticket size). Default: hvac.",
  },
  fieldTechs: {
    type: "number",
    description: "Number of field technicians / trucks (1–50). Default: 3.",
  },
  officeStaff: {
    type: "number",
    description: "Number of office/dispatch staff (0–15). Default: 2.",
  },
  monthlyJobs: {
    type: "number",
    description: "Completed jobs per month (10–3000, affects per-job tiers like ServiceM8). Default: 140.",
  },
  billingCycle: {
    type: "string",
    enum: ["annual", "monthly"],
    description: "Software billing cycle. Default: annual.",
  },
  monthlyCardVolumeUsd: {
    type: "number",
    description: "Monthly credit/debit card payment volume in USD. Default: 36000.",
  },
  cardPresentSharePct: {
    type: "number",
    description: "Share of card volume swiped/tapped on-site (0–100). Default: 60.",
  },
  monthlyAchVolumeUsd: {
    type: "number",
    description: "Monthly ACH / eCheck bank transfer volume in USD. Default: 9000.",
  },
  avgAchInvoiceUsd: {
    type: "number",
    description: "Average ACH invoice size in USD (exposes uncapped 1% ACH vs $5 Stripe cap). Default: 900.",
  },
  instantPayoutSharePct: {
    type: "number",
    description: "Share of payout volume using instant payouts (0–100). Default: 0.",
  },
  surchargePassThroughPct: {
    type: "number",
    description: "Share of credit card processing fees passed to customers where supported (0–100). Default: 0.",
  },
  requireQuickBooks: {
    type: "string",
    enum: ["none", "qbo", "qbd"],
    description: "QuickBooks integration requirement (none, qbo, qbd). Default: qbo.",
  },
  requireTwoWaySms: {
    type: "boolean",
    description: "Require two-way customer SMS messaging. Default: false.",
  },
  requireVehicleGpsHw: {
    type: "boolean",
    description: "Include OBD-II fleet GPS tracking add-on per truck. Default: false.",
  },
  requireVoipCallTracking: {
    type: "boolean",
    description: "Include integrated VoIP & call tracking add-on. Default: false.",
  },
  requireAiReceptionist: {
    type: "boolean",
    description: "Include 24/7 AI receptionist add-on. Default: false.",
  },
  requireMarketingSuite: {
    type: "boolean",
    description: "Include automated marketing campaigns add-on. Default: false.",
  },
  androidTechCount: {
    type: "number",
    description: "Number of field techs using Android phones (flags iOS-only hardware cost on ServiceM8). Default: 2.",
  },
  includeIosHardwareReplacement: {
    type: "boolean",
    description: "Add $499/tech iOS hardware replacement into Year-1 setup for iOS-only apps. Default: false.",
  },
  horizonYears: {
    type: "number",
    enum: [1, 3],
    description: "TCO comparison horizon in years (1 or 3). Default: 1.",
  },
};

export const MCP_TOOLS = [
  {
    name: "calculate_fsm_tco",
    description:
      "Calculate 12-month and 36-month true all-in Total Cost of Ownership (TCO) for a specific US field service management (FSM) vendor including seat buckets/ghost seats, credit card & uncapped ACH processing fees, modular add-ons, onboarding fees, and actionable hidden-fee warnings.",
    inputSchema: {
      type: "object",
      properties: {
        vendor: {
          type: "string",
          description:
            "FSM vendor slug (jobber, housecall-pro, servicetitan, workiz, fieldpulse, servicem8, gorilladesk, kickserv, yardbook, service-fusion, tradify, markate).",
        },
        forceTierId: {
          type: "string",
          description: "Optional tier ID override instead of automatic optimal tier selection.",
        },
        ...TEAM_INPUT_PROPERTIES,
      },
      required: ["vendor"],
    },
  },
  {
    name: "compare_fsm_vendors",
    description:
      "Rank all 12 audited US field service management (FSM) platforms (or a custom subset) by true 12-month or 36-month all-in TCO for a home service trade crew, exposing hidden payment fees, ghost seats, and modular add-on bloat.",
    inputSchema: {
      type: "object",
      properties: {
        vendors: {
          type: "array",
          items: { type: "string" },
          description: "Optional list of vendor slugs to compare (omit or pass ['all'] for all 12 vendors).",
        },
        ...TEAM_INPUT_PROPERTIES,
      },
    },
  },
  {
    name: "calculate_upgrade_breakeven",
    description:
      "Calculate the incremental annual revenue (at a given gross margin %) and billable technician hours saved per month needed to break even when upgrading between two FSM platforms (for example Jobber or Housecall Pro to ServiceTitan).",
    inputSchema: {
      type: "object",
      properties: {
        fromVendor: {
          type: "string",
          description: "Current FSM vendor slug (default: jobber).",
        },
        toVendor: {
          type: "string",
          description: "Target upgrade FSM vendor slug (default: servicetitan).",
        },
        grossMarginPct: {
          type: "number",
          description: "Company gross margin percentage (5–90, default: 45).",
        },
        hourlyMedianWageUsd: {
          type: "number",
          description: "BLS median technician W-2 hourly wage in USD (default: 29.33 for HVAC).",
        },
        burdenMultiplier: {
          type: "number",
          description: "Shop billable labor multiplier over W-2 wage (default: 2.8).",
        },
        ...TEAM_INPUT_PROPERTIES,
      },
    },
  },
  {
    name: "list_fsm_vendors",
    description:
      "List all 12 audited US field service management (FSM) platforms with billing model, card/ACH rates, ACH cap status, contract lock-in, and primary hidden-fee headlines.",
    inputSchema: {
      type: "object",
      properties: {
        trade: {
          type: "string",
          description: "Optional trade filter (e.g. hvac, plumbing, roofing, lawn-care, pest-control) or 'all'.",
        },
      },
    },
  },
];

export function dispatchToolCall(toolName, args = {}) {
  switch (toolName) {
    case "calculate_fsm_tco": {
      const { vendor, forceTierId, ...teamInput } = args;
      return calculateVendorTco(vendor, teamInput, { forceTierId });
    }
    case "compare_fsm_vendors": {
      const { vendors, ...teamInput } = args;
      return calculateAllVendors(teamInput, vendors);
    }
    case "calculate_upgrade_breakeven": {
      const {
        fromVendor,
        toVendor,
        grossMarginPct,
        hourlyMedianWageUsd,
        burdenMultiplier,
        ...teamInput
      } = args;
      return calculateUpgradeBreakeven({
        fromVendor,
        toVendor,
        grossMarginPct,
        hourlyMedianWageUsd,
        burdenMultiplier,
        teamInput,
      });
    }
    case "list_fsm_vendors": {
      return listFsmVendors(args.trade || "all");
    }
    default:
      throw new Error(`Unknown tool: ${toolName}`);
  }
}
