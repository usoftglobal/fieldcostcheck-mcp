export {
  DEFAULT_AVG_TICKET_BY_TRADE,
  DEFAULT_TEAM_INPUT,
  FSM_INPUT_LIMITS,
  IOS_HARDWARE_UNIT_COST_USD,
  calculateAllVendors,
  calculatePaybackHoursPerTech,
  calculateUpgradeBreakeven,
  calculateUpgradeBreakevenRevenue,
  calculateVendorTco,
  getCatalog,
  listFsmVendors,
  sanitizeTeamInput,
  selectOptimalTier,
} from "./engine.js";
export { MCP_TOOLS, dispatchToolCall } from "./tools.js";
export { startStdioMcpServer } from "./mcp-server.js";
