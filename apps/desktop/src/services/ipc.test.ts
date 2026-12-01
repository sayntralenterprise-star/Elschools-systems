import { describe, expect, it } from "vitest";
import {
  canAccessAiAgent,
  describeCapacityStatus,
  describeStorageAlert,
  describeUpdateStatus,
  formatBytes,
  formatEmpError,
  formatFixedX100,
  formatMoney,
  hasPermission,
  type AuthSession,
} from "./ipc";

describe("EMP IPC helpers", () => {
  it("formats structured Rust EmpError payloads clearly", () => {
    const msg = formatEmpError({
      code: "FORBIDDEN",
      message: "Missing required permission: finance.void",
      user_action: "Sign in with an administrator account.",
      field_errors: {},
    });
    expect(msg).toContain("Missing required permission: finance.void");
    expect(msg).toContain("Sign in with an administrator account.");
  });

  it("formats byte sizes, UGX minor units, and fixed-point scores cleanly", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(2 * 1024 * 1024)).toBe("2.00 MB");
    expect(formatMoney(850000, "UGX")).toContain("UGX");
    expect(formatFixedX100(443)).toBe("4.43");
  });

  it("evaluates RBAC permissions accurately", () => {
    const session: AuthSession = {
      user_id: "u1",
      institution_id: "i1",
      username: "teacher1",
      full_name: "Teacher One",
      roles: ["teacher_lecturer"],
      permissions: ["students.read", "attendance.write"],
      must_change_password: false,
    };
    expect(hasPermission(session, "attendance.write")).toBe(true);
    expect(hasPermission(session, "users.manage")).toBe(false);
    expect(hasPermission(null, "attendance.write")).toBe(false);
  });

  it("describes LIC-005 capacity statuses accurately", () => {
    expect(describeCapacityStatus("ok").tone).toBe("emerald");
    expect(describeCapacityStatus("warn_90").tone).toBe("amber");
    expect(describeCapacityStatus("grace_100_to_110").label).toContain("Grace");
    expect(describeCapacityStatus("blocked_over_110").tone).toBe("rose");
  });

  it("describes Phase 4 update history statuses cleanly", () => {
    expect(describeUpdateStatus("verified").tone).toBe("emerald");
    expect(describeUpdateStatus("pre_backup_ready").label).toContain("Backup");
    expect(describeUpdateStatus("quarantined").tone).toBe("rose");
    expect(describeUpdateStatus("rolled_back").tone).toBe("slate");
  });

  it("describes Cloud R2 storage alert levels accurately", () => {
    expect(describeStorageAlert("none").tone).toBe("emerald");
    expect(describeStorageAlert("warn_80").tone).toBe("amber");
    expect(describeStorageAlert("warn_95").tone).toBe("rose");
    expect(describeStorageAlert("over_quota").label).toContain("Over Quota");
  });

  it("enforces local RBAC boundaries for modular AI agents", () => {
    const teacher: AuthSession = {
      user_id: "u1",
      institution_id: "i1",
      username: "teacher1",
      full_name: "Teacher One",
      roles: ["teacher_lecturer"],
      permissions: ["students.read", "attendance.write"],
      must_change_password: false,
    };
    expect(canAccessAiAgent(teacher, "academic")).toBe(true);
    expect(canAccessAiAgent(teacher, "teaching")).toBe(true);
    expect(canAccessAiAgent(teacher, "finance")).toBe(false);
    expect(canAccessAiAgent(teacher, "reporting")).toBe(false);
    expect(canAccessAiAgent(null, "communication")).toBe(false);
  });
});
