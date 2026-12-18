import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_TEAM_INPUT,
  calculateAllVendors,
  calculateUpgradeBreakeven,
  calculateVendorTco,
  listFsmVendors,
} from "../src/engine.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CLI_PATH = join(__dirname, "..", "bin", "cli.js");

test("contains all 12 audited US FSM vendors", () => {
  const res = listFsmVendors();
  assert.equal(res.count, 12);
  const slugs = new Set(res.vendors.map((v) => v.slug));
  for (const expected of [
    "jobber",
    "housecall-pro",
    "servicetitan",
    "workiz",
    "fieldpulse",
    "servicem8",
    "gorilladesk",
    "kickserv",
    "yardbook",
    "service-fusion",
    "tradify",
    "markate",
  ]) {
    assert.ok(slugs.has(expected), `Missing vendor ${expected}`);
  }
});

test("exposes $115 ACH cap gap on a $12,000 HVAC invoice (Jobber 1% uncapped vs GorillaDesk $5 cap)", () => {
  const input = {
    ...DEFAULT_TEAM_INPUT,
    monthlyCardVolumeUsd: 0,
    monthlyAchVolumeUsd: 12000,
    avgAchInvoiceUsd: 12000,
  };
  const jobber = calculateVendorTco("jobber", input);
  const gorilla = calculateVendorTco("gorilladesk", input);
  assert.equal(jobber.achFeeMonthlyUsd, 120);
  assert.equal(gorilla.achFeeMonthlyUsd, 5);
  assert.equal(jobber.achFeeMonthlyUsd - gorilla.achFeeMonthlyUsd, 115);
  assert.ok(jobber.warnings.some((w) => w.includes("Uncapped")));
});

test("exposes Housecall Pro ghost seats for a 3-person crew on 5-seat Essentials bucket", () => {
  const res = calculateVendorTco("housecall-pro", {
    ...DEFAULT_TEAM_INPUT,
    fieldTechs: 2,
    officeStaff: 1,
    requireQuickBooks: "qbo",
  });
  assert.equal(res.selectedTierName, "Essentials (5 Users)");
  assert.equal(res.totalSeats, 3);
  assert.equal(res.paidSeats, 5);
  assert.equal(res.ghostSeats, 2);
});

test("flags ServiceM8 iOS-only hardware replacement warning for Android techs", () => {
  const res = calculateVendorTco("servicem8", {
    ...DEFAULT_TEAM_INPUT,
    fieldTechs: 4,
    androidTechCount: 3,
    includeIosHardwareReplacement: true,
  });
  assert.equal(res.iosHardwareWarningUsd, 1497);
  assert.equal(res.oneTimeSetupUsd, 1497);
  assert.ok(res.warnings.some((w) => w.includes("iOS-first")));
});

test("compares all 12 vendors in ascending TCO order and calculates upgrade breakeven", () => {
  const cmp = calculateAllVendors({ fieldTechs: 12, officeStaff: 3, monthlyCardVolumeUsd: 120000 });
  assert.equal(cmp.count, 12);
  for (let i = 1; i < cmp.rankings.length; i++) {
    assert.ok(cmp.rankings[i].horizonAllInUsd >= cmp.rankings[i - 1].horizonAllInUsd);
  }
  const be = calculateUpgradeBreakeven({
    fromVendor: "jobber",
    toVendor: "servicetitan",
    grossMarginPct: 45,
    teamInput: { fieldTechs: 10, officeStaff: 2 },
  });
  assert.ok(be.deltaYear1AllInUsd > 0);
  assert.ok(be.requiredAnnualIncrementalRevenueUsd > be.deltaYear1AllInUsd);
});

test("CLI --json output works for calc, compare, breakeven, and vendors", () => {
  for (const args of [
    ["calc", "--vendor", "jobber", "--techs", "4", "--office", "1", "--json"],
    ["compare", "--techs", "3", "--office", "2", "--json"],
    ["breakeven", "--from", "jobber", "--to", "servicetitan", "--json"],
    ["vendors", "--trade", "hvac", "--json"],
  ]) {
    const proc = spawnSync(process.execPath, [CLI_PATH, ...args], { encoding: "utf8" });
    assert.equal(proc.status, 0, proc.stderr);
    const parsed = JSON.parse(proc.stdout);
    assert.equal(typeof parsed, "object");
  }
});

test("MCP stdio JSON-RPC 2.0 server handles initialize, tools/list, and tools/call", () => {
  const requests = [
    JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1.0" } },
    }),
    JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
    JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    JSON.stringify({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "calculate_fsm_tco",
        arguments: { vendor: "jobber", fieldTechs: 3, officeStaff: 2, monthlyCardVolumeUsd: 36000 },
      },
    }),
  ].join("\n") + "\n";

  const proc = spawnSync(process.execPath, [CLI_PATH, "mcp"], {
    input: requests,
    encoding: "utf8",
  });
  assert.equal(proc.status, 0, proc.stderr);
  const lines = proc.stdout.trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(lines.length, 3);
  assert.equal(lines[0].result.serverInfo.name, "fieldcostcheck-mcp");
  assert.equal(lines[1].result.tools.length, 4);
  assert.equal(lines[2].result.structuredContent.vendorSlug, "jobber");
  assert.ok(lines[2].result.structuredContent.year1AllInUsd > 0);
});
