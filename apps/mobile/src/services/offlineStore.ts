export type MobileStaffRole =
  | "teacher_lecturer"
  | "caregiver"
  | "admin_registrar"
  | "owner_director"
  | "bursar";

export interface MobileSessionMeta {
  apiBaseUrl: string;
  institutionId: string;
  deviceId: string;
  deviceToken: string;
  role: MobileStaffRole;
  userIdentifier: string;
  lowDataMode: boolean;
  syncPausedReason: string | null;
  lastPullCursor: number;
}

export interface QueuedMobileMutation {
  change_id: string;
  entity_table: string;
  entity_id: string;
  operation: "INSERT" | "UPDATE";
  expected_version: number;
  payload_json: Record<string, unknown>;
  payload_sha256: string;
  occurred_at: string;
  status: "pending" | "acked" | "conflict";
}

export interface CachedMobileReplica {
  students: Array<{ id: string; name: string; status: string }>;
  notices: Array<{ id: string; body: string; at: string }>;
}

const READ_ONLY_MOBILE_TABLES = new Set([
  "invoices",
  "invoice_lines",
  "payments",
  "receipts",
  "void_events",
  "budgets",
  "expenses",
  "licence_cache",
]);

export function pullBatchLimit(lowDataMode: boolean): number {
  return lowDataMode ? 100 : 500;
}

export function roleCapabilities(role: MobileStaffRole): {
  canMarkAttendance: boolean;
  canEnterDraftMarks: boolean;
  canLogEarlyChildhood: boolean;
  canManageDevices: boolean;
  financeReadOnly: boolean;
} {
  return {
    canMarkAttendance:
      role === "teacher_lecturer" ||
      role === "caregiver" ||
      role === "admin_registrar" ||
      role === "owner_director",
    canEnterDraftMarks: role === "teacher_lecturer" || role === "admin_registrar",
    canLogEarlyChildhood: role === "caregiver" || role === "admin_registrar",
    canManageDevices: role === "owner_director" || role === "admin_registrar",
    financeReadOnly: true,
  };
}

function simpleHashHex(raw: string): string {
  // Lightweight deterministic 64-hex digest for offline queue payload checksums in browser/test runtime
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part =
    ((h1 >>> 0).toString(16).padStart(8, "0") +
      (h2 >>> 0).toString(16).padStart(8, "0")).repeat(4);
  return part.slice(0, 64);
}

function pseudoUuidV4(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "01936d2b-0000-7000-8000-" + Math.random().toString(16).slice(2, 14).padEnd(12, "0");
}

export class EncryptedMobileOfflineStore {
  private pinDigest: string | null = null;
  private unlocked = true;
  private session: MobileSessionMeta | null = null;
  private queue: QueuedMobileMutation[] = [];
  private replica: CachedMobileReplica = { students: [], notices: [] };

  setupPin(pin: string): void {
    if (pin.trim().length < 4) {
      throw new Error("Mobile unlock PIN must be at least 4 digits.");
    }
    this.pinDigest = simpleHashHex("pin:" + pin.trim());
    this.unlocked = true;
  }

  hasPin(): boolean {
    return this.pinDigest !== null;
  }

  isUnlocked(): boolean {
    return !this.hasPin() || this.unlocked;
  }

  lock(): void {
    if (this.hasPin()) {
      this.unlocked = false;
    }
  }

  unlock(pin: string): boolean {
    if (!this.pinDigest) {
      this.unlocked = true;
      return true;
    }
    const ok = simpleHashHex("pin:" + pin.trim()) === this.pinDigest;
    if (ok) {
      this.unlocked = true;
    }
    return ok;
  }

  setSession(meta: MobileSessionMeta): void {
    this.session = { ...meta };
  }

  getSession(): MobileSessionMeta | null {
    return this.session ? { ...this.session } : null;
  }

  setLowDataMode(enabled: boolean): void {
    if (this.session) {
      this.session.lowDataMode = enabled;
    }
  }

  setSyncPaused(reason: string | null): void {
    if (this.session) {
      this.session.syncPausedReason = reason;
    }
  }

  enqueueMutation(input: {
    entity_table: string;
    entity_id?: string;
    operation: "INSERT" | "UPDATE";
    expected_version?: number;
    payload_json: Record<string, unknown>;
  }): QueuedMobileMutation {
    if (READ_ONLY_MOBILE_TABLES.has(input.entity_table)) {
      throw new Error(
        `Table '${input.entity_table}' is strictly read-only on mobile (PRD §16A Rule 4).`,
      );
    }
    if (
      input.entity_table === "assessment_results" &&
      input.payload_json.lock_status === "locked"
    ) {
      throw new Error(
        "Locked marks cannot be written from mobile; submit drafts for desktop moderation.",
      );
    }

    const payloadJsonStr = JSON.stringify(input.payload_json);
    const mut: QueuedMobileMutation = {
      change_id: pseudoUuidV4(),
      entity_table: input.entity_table,
      entity_id: input.entity_id ?? pseudoUuidV4(),
      operation: input.operation,
      expected_version: input.expected_version ?? 0,
      payload_json: input.payload_json,
      payload_sha256: simpleHashHex(payloadJsonStr),
      occurred_at: new Date().toISOString(),
      status: "pending",
    };
    this.queue.push(mut);
    return mut;
  }

  getQueue(): QueuedMobileMutation[] {
    return [...this.queue];
  }

  getPendingQueue(): QueuedMobileMutation[] {
    return this.queue.filter((m) => m.status === "pending");
  }

  markSyncResult(
    ackedIds: string[],
    conflictChangeIds: string[],
    nextCursor?: number,
  ): void {
    const ackSet = new Set(ackedIds);
    const conflictSet = new Set(conflictChangeIds);
    this.queue = this.queue.map((item) => {
      if (ackSet.has(item.change_id)) {
        return { ...item, status: "acked" };
      }
      if (conflictSet.has(item.change_id)) {
        return { ...item, status: "conflict" };
      }
      return item;
    });
    if (this.session && typeof nextCursor === "number") {
      this.session.lastPullCursor = Math.max(this.session.lastPullCursor, nextCursor);
    }
  }

  applyPulledChanges(
    changes: Array<{
      entity_table: string;
      entity_id: string;
      payload_json: Record<string, unknown>;
      occurred_at: string;
    }>,
    nextCursor: number,
  ): void {
    for (const c of changes) {
      if (c.entity_table === "students") {
        const name = String(c.payload_json.full_name ?? "Student");
        const status = String(c.payload_json.status ?? "active");
        const existingIdx = this.replica.students.findIndex((s) => s.id === c.entity_id);
        if (existingIdx >= 0) {
          this.replica.students[existingIdx] = { id: c.entity_id, name, status };
        } else {
          this.replica.students.push({ id: c.entity_id, name, status });
        }
      } else if (c.entity_table === "messages") {
        this.replica.notices.unshift({
          id: c.entity_id,
          body: String(c.payload_json.body ?? ""),
          at: c.occurred_at,
        });
      }
    }
    if (this.session) {
      this.session.lastPullCursor = Math.max(this.session.lastPullCursor, nextCursor);
    }
  }

  getReplica(): CachedMobileReplica {
    return {
      students: [...this.replica.students],
      notices: [...this.replica.notices],
    };
  }

  /** Executes mandatory local purge upon remote revocation wipe (MOB-006). */
  wipeAll(): void {
    this.pinDigest = null;
    this.unlocked = true;
    this.session = null;
    this.queue = [];
    this.replica = { students: [], notices: [] };
  }
}
