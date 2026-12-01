import { describe, expect, it } from "vitest";
import {
  canPerformFinanceAction,
  formatBytes,
  formatRevenueUgx,
} from "./adminApi";

describe("EMP Vendor Admin Portal helpers", () => {
  it("enforces MFA and finance/super admin RBAC for financial actions", () => {
    expect(canPerformFinanceAction("finance_admin", true)).toBe(true);
    expect(canPerformFinanceAction("super_admin", true)).toBe(true);
    expect(canPerformFinanceAction("finance_admin", false)).toBe(false);
    expect(canPerformFinanceAction("support_agent", true)).toBe(false);
    expect(canPerformFinanceAction("release_manager", true)).toBe(false);
  });

  it("formats UGX revenue and Cloudflare R2 storage metrics cleanly", () => {
    expect(formatRevenueUgx(1_850_000)).toContain("UGX");
    expect(formatBytes(1024 * 1024 * 2)).toBe("2.00 MB");
  });
});
