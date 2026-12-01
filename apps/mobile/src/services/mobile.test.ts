import { describe, expect, it } from "vitest";
import {
  EncryptedMobileOfflineStore,
  pullBatchLimit,
  roleCapabilities,
} from "./offlineStore";

describe("EMP Mobile Companion offline store & guardrails (PRD §16A)", () => {
  it("enforces read-only finance and locked-marks restrictions on offline queue", () => {
    const store = new EncryptedMobileOfflineStore();

    // Permitted mobile writes: attendance & draft marks
    const att = store.enqueueMutation({
      entity_table: "student_attendance",
      operation: "INSERT",
      payload_json: { student_id: "s1", status: "present", date: "2026-11-28" },
    });
    const draft = store.enqueueMutation({
      entity_table: "assessment_results",
      operation: "INSERT",
      payload_json: { student_id: "s1", raw_score_x100: 7900, lock_status: "draft" },
    });
    expect(store.getPendingQueue()).toHaveLength(2);

    // Finance and locked marks strictly forbidden on mobile
    expect(() =>
      store.enqueueMutation({
        entity_table: "payments",
        operation: "INSERT",
        payload_json: { amount_minor: 500000 },
      }),
    ).toThrow(/read-only/i);

    expect(() =>
      store.enqueueMutation({
        entity_table: "assessment_results",
        operation: "UPDATE",
        payload_json: { raw_score_x100: 9900, lock_status: "locked" },
      }),
    ).toThrow(/Locked marks/i);

    // Ack & conflict updates transition queue accurately
    store.markSyncResult([att.change_id], [draft.change_id], 42);
    expect(store.getPendingQueue()).toHaveLength(0);
    expect(store.getQueue().find((q) => q.change_id === draft.change_id)?.status).toBe(
      "conflict",
    );
  });

  it("enforces PIN lock and wipes all local data on remote revocation", () => {
    const store = new EncryptedMobileOfflineStore();
    store.setupPin("4321");
    store.lock();
    expect(store.isUnlocked()).toBe(false);
    expect(store.unlock("0000")).toBe(false);
    expect(store.unlock("4321")).toBe(true);

    store.setSession({
      apiBaseUrl: "https://api.emp.example",
      institutionId: "inst-1",
      deviceId: "dev-1",
      deviceToken: "jwt-1",
      role: "caregiver",
      userIdentifier: "caregiver.mary",
      lowDataMode: true,
      syncPausedReason: null,
      lastPullCursor: 12,
    });
    store.enqueueMutation({
      entity_table: "ec_daily_care_logs",
      operation: "INSERT",
      payload_json: { mood: "Happy", nap_minutes: 45 },
    });

    store.wipeAll();
    expect(store.getSession()).toBeNull();
    expect(store.getQueue()).toHaveLength(0);
    expect(store.hasPin()).toBe(false);
  });

  it("applies low-data mode batch sizing and strict Phase 8 role capabilities", () => {
    expect(pullBatchLimit(true)).toBe(100);
    expect(pullBatchLimit(false)).toBe(500);

    const teacherCaps = roleCapabilities("teacher_lecturer");
    expect(teacherCaps.canMarkAttendance).toBe(true);
    expect(teacherCaps.canEnterDraftMarks).toBe(true);
    expect(teacherCaps.canManageDevices).toBe(false);
    expect(teacherCaps.financeReadOnly).toBe(true);

    const adminCaps = roleCapabilities("owner_director");
    expect(adminCaps.canManageDevices).toBe(true);
    expect(adminCaps.financeReadOnly).toBe(true);
  });
});
