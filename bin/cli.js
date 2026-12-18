#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  calculateAllVendors,
  calculateUpgradeBreakeven,
  calculateVendorTco,
  listFsmVendors,
} from "../src/engine.js";
import { startStdioMcpServer } from "../src/mcp-server.js";
import { MCP_TOOLS, dispatchToolCall } from "../src/tools.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dirname, "..", "package.json"), "utf8"));

function parseFlags(argv) {
  const flags = {};
  const positionals = [];
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const eq = token.indexOf("=");
      if (eq !== -1) {
        flags[token.slice(2, eq)] = token.slice(eq + 1);
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith("--")) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positionals.push(token);
    }
  }
  return { flags, positionals };
}

function asBool(v) {
  if (v === true) return true;
  if (typeof v === "string") return ["1", "true", "yes"].includes(v.toLowerCase());
  return false;
}

function formatTable(headers, rows) {
  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => String(r[i] ?? "").length))
  );
  const line = (cols) => cols.map((c, i) => String(c ?? "").padEnd(widths[i])).join("  ");
  return [line(headers), widths.map((w) => "-".repeat(w)).join("  "), ...rows.map(line)].join("\n");
}

function buildTeamInputFromFlags(flags) {
  const out = {};
  if (flags.trade !== undefined) out.trade = String(flags.trade);
  if (flags.techs !== undefined) out.fieldTechs = Number(flags.techs);
  if (flags.office !== undefined) out.officeStaff = Number(flags.office);
  if (flags.jobs !== undefined) out.monthlyJobs = Number(flags.jobs);
  if (flags.billing !== undefined) out.billingCycle = String(flags.billing);
  if (flags["card-vol"] !== undefined) out.monthlyCardVolumeUsd = Number(flags["card-vol"]);
  if (flags["cp-share"] !== undefined) out.cardPresentSharePct = Number(flags["cp-share"]);
  if (flags["ach-vol"] !== undefined) out.monthlyAchVolumeUsd = Number(flags["ach-vol"]);
  if (flags["ach-invoice"] !== undefined) out.avgAchInvoiceUsd = Number(flags["ach-invoice"]);
  if (flags["instant-payout"] !== undefined) out.instantPayoutSharePct = Number(flags["instant-payout"]);
  if (flags["surcharge-pass"] !== undefined) out.surchargePassThroughPct = Number(flags["surcharge-pass"]);
  if (flags.qb !== undefined) out.requireQuickBooks = String(flags.qb);
  if (flags.sms !== undefined) out.requireTwoWaySms = asBool(flags.sms);
  if (flags.gps !== undefined) out.requireVehicleGpsHw = asBool(flags.gps);
  if (flags.voip !== undefined) out.requireVoipCallTracking = asBool(flags.voip);
  if (flags.ai !== undefined) out.requireAiReceptionist = asBool(flags.ai);
  if (flags.marketing !== undefined) out.requireMarketingSuite = asBool(flags.marketing);
  if (flags["android-techs"] !== undefined) out.androidTechCount = Number(flags["android-techs"]);
  if (flags["include-ios-hw"] !== undefined) out.includeIosHardwareReplacement = asBool(flags["include-ios-hw"]);
  if (flags.years !== undefined) out.horizonYears = Number(flags.years);
  return out;
}

function printHelp() {
  console.log(`${pkg.name} v${pkg.version} — US Field Service Management (FSM) TCO CLI & MCP Server
Backed by https://fieldcostcheck.com/

Usage:
  fieldcostcheck-mcp                      Start stdio MCP server (default)
  fieldcostcheck-mcp mcp                  Start stdio MCP server
  fieldcostcheck-mcp calc [options]       Calculate Year-1 & 3-Year TCO for one FSM vendor
  fieldcostcheck-mcp compare [options]    Rank all 12 US FSM platforms by true all-in TCO
  fieldcostcheck-mcp breakeven [options]  Calculate upgrade breakeven revenue (e.g. Jobber -> ServiceTitan)
  fieldcostcheck-mcp vendors [options]    List all 12 audited US FSM vendors and rate cards

Options:
  --vendor <slug>         Vendor slug (jobber, housecall-pro, servicetitan, workiz, gorilladesk, ...)
  --vendors <csv>         Comma-separated vendor slugs or "all" (for compare)
  --from <slug>           Current vendor slug (for breakeven, default: jobber)
  --to <slug>             Target vendor slug (for breakeven, default: servicetitan)
  --trade <slug>          hvac | plumbing | electrical | roofing | lawn-care | pest-control | cleaning | handyman | garage-door | pool-service
  --techs <n>             Field technicians / trucks (default: 3)
  --office <n>            Office / dispatch staff (default: 2)
  --jobs <n>              Monthly jobs (default: 140)
  --billing <cycle>       annual (default) | monthly
  --card-vol <usd>        Monthly card payment volume USD (default: 36000)
  --cp-share <pct>        Card-present share % (default: 60)
  --ach-vol <usd>         Monthly ACH volume USD (default: 9000)
  --ach-invoice <usd>     Average ACH invoice USD (default: 900)
  --qb <mode>             qbo (default) | qbd | none
  --sms --gps --voip --ai --marketing  Enable modular add-ons
  --years <1|3>           TCO horizon years (default: 1)
  --margin <pct>          Gross margin % for breakeven (default: 45)
  --json                  Output machine-readable JSON
  --help, -h              Show this help message
  --version, -v           Show version
`);
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args[0] === "mcp" || args[0] === "serve" || args[0] === "--mcp") {
    startStdioMcpServer({
      name: pkg.name,
      version: pkg.version,
      tools: MCP_TOOLS,
      callTool: dispatchToolCall,
    });
    return;
  }

  if (args.includes("--help") || args.includes("-h") || args[0] === "help") {
    printHelp();
    return;
  }

  if (args.includes("--version") || args.includes("-v")) {
    console.log(pkg.version);
    return;
  }

  const cmd = args[0];
  const { flags, positionals } = parseFlags(args.slice(1));
  const wantJson = asBool(flags.json);
  const teamInput = buildTeamInputFromFlags(flags);

  try {
    if (cmd === "calc") {
      const vendor = String(flags.vendor ?? positionals[0] ?? "jobber");
      const result = calculateVendorTco(vendor, teamInput, {
        forceTierId: typeof flags.tier === "string" ? flags.tier : undefined,
      });
      if (wantJson) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(`${result.vendorName} — ${result.selectedTierName}`);
        console.log(`  Seats:             ${result.totalSeats} active (${result.paidSeats} paid, ${result.ghostSeats} ghost)`);
        console.log(`  Base Software/mo:  $${result.baseSubscriptionMonthlyUsd.toLocaleString("en-US")}`);
        console.log(`  Add-Ons/mo:        $${result.addonsMonthlyUsd.toLocaleString("en-US")}`);
        console.log(`  Net Payment Fee:   $${result.netPaymentFeeMonthlyUsd.toLocaleString("en-US")}/mo (Card $${result.cardFeeMonthlyUsd} + ACH $${result.achFeeMonthlyUsd})`);
        if (result.oneTimeSetupUsd > 0) console.log(`  One-Time Setup:    $${result.oneTimeSetupUsd.toLocaleString("en-US")}`);
        console.log(`  Year-1 All-In:     $${result.year1AllInUsd.toLocaleString("en-US")} (${result.hiddenFeeMultiple}x advertised)`);
        console.log(`  3-Year All-In:     $${result.threeYearAllInUsd.toLocaleString("en-US")}`);
        if (result.warnings.length > 0) {
          console.log("  Warnings:");
          for (const w of result.warnings) console.log(`    - ${w}`);
        }
        console.log(`  Reference:         ${result.sourceUrl}`);
      }
      return;
    }

    if (cmd === "compare") {
      const vendors =
        typeof flags.vendors === "string"
          ? flags.vendors.split(",").map((s) => s.trim()).filter(Boolean)
          : null;
      const result = calculateAllVendors(teamInput, vendors);
      if (wantJson) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(
          `US FSM ${result.input.horizonYears}-Year All-In TCO Ranking — ${result.input.fieldTechs} techs + ${result.input.officeStaff} office (${result.input.trade}, $${result.input.monthlyCardVolumeUsd.toLocaleString("en-US")}/mo card, $${result.input.monthlyAchVolumeUsd.toLocaleString("en-US")}/mo ACH)`
        );
        console.log(
          formatTable(
            ["#", "Vendor", "Tier", "SW+Add/mo", "Pay Fee/mo", `${result.input.horizonYears}Y All-In`, "vs Lowest"],
            result.rankings.map((r) => [
              r.rank,
              r.vendorName,
              r.selectedTierName,
              `$${r.monthlyRecurringSoftwareUsd.toLocaleString("en-US")}`,
              `$${r.netPaymentFeeMonthlyUsd.toLocaleString("en-US")}`,
              `$${r.horizonAllInUsd.toLocaleString("en-US")}`,
              r.deltaVsLowestHorizonUsd === 0 ? "Lowest" : `+$${r.deltaVsLowestHorizonUsd.toLocaleString("en-US")}`,
            ])
          )
        );
        console.log(`\nSource: ${result.sourceUrl}`);
      }
      return;
    }

    if (cmd === "breakeven") {
      const result = calculateUpgradeBreakeven({
        fromVendor: String(flags.from ?? positionals[0] ?? "jobber"),
        toVendor: String(flags.to ?? positionals[1] ?? "servicetitan"),
        grossMarginPct: flags.margin !== undefined ? Number(flags.margin) : 45,
        hourlyMedianWageUsd: flags.wage !== undefined ? Number(flags.wage) : 29.33,
        teamInput,
      });
      if (wantJson) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(`FSM Upgrade Breakeven: ${result.fromVendor.name} -> ${result.toVendor.name}`);
        console.log(`  Year-1 Cost Delta:         $${result.deltaYear1AllInUsd.toLocaleString("en-US")}`);
        console.log(`  Required Extra Revenue/yr: $${result.requiredAnnualIncrementalRevenueUsd.toLocaleString("en-US")} (at ${result.grossMarginPct}% gross margin)`);
        console.log(`  Payback per Tech:          ${result.incrementalPaybackPerTech.hoursPerTechPerMonth} hrs/mo (~${result.incrementalPaybackPerTech.minutesPerTechPerWeek} min/wk @ $${result.incrementalPaybackPerTech.billableRateUsd}/hr)`);
        console.log(`  Reference:                 ${result.sourceUrl}`);
      }
      return;
    }

    if (cmd === "vendors") {
      const result = listFsmVendors(typeof flags.trade === "string" ? flags.trade : "all");
      if (wantJson) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(`${result.indexName} (${result.count} vendors, v${result.datasetVersion})`);
        console.log(
          formatTable(
            ["Slug", "Vendor", "Base/mo", "Card (CP/CNP)", "ACH", "Lock"],
            result.vendors.map((v) => [
              v.slug,
              v.name,
              `$${v.advertisedBaseMonthlyUsd}`,
              `${v.cardPresentPct}% / ${v.cardCnpPct}%`,
              v.achCapPerTxnUsd === null ? `${v.achPct}% uncapped` : `${v.achPct}% ($${v.achCapPerTxnUsd} cap)`,
              v.contractLockMonths > 0 ? `${v.contractLockMonths}m` : "None",
            ])
          )
        );
        console.log(`\nFull matrix: ${result.sourceUrl}`);
      }
      return;
    }

    console.error(`Unknown command: ${cmd}. Run "fieldcostcheck-mcp --help" for usage.`);
    process.exit(1);
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}

main();
