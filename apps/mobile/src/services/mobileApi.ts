import {
  pullBatchLimit,
  type EncryptedMobileOfflineStore,
  type MobileStaffRole,
} from "./offlineStore";

export const MOBILE_APP_VERSION = "0.1.0";

export interface BoundDeviceRecord {
  id: string;
  user_identifier: string;
  role: string;
  platform: string;
  device_label: string | null;
  status: string;
  wipe_required: boolean;
}

export interface MobileAiResponse {
  response_text: string;
  ai_generated_advisory: boolean;
  credits_charged: number;
  credits_remaining: number;
}

async function mobileFetchJson<T>(
  store: EncryptedMobileOfflineStore,
  url: string,
  init: RequestInit,
): Promise<T> {
  const session = store.getSession();
  const headers = new Headers(init.headers ?? {});
  headers.set("Content-Type", "application/json");
  headers.set("Accept", "application/json");
  headers.set("X-App-Platform", "mobile-android");
  headers.set("X-App-Version", MOBILE_APP_VERSION);
  if (session?.deviceToken) {
    headers.set("Authorization", `Bearer ${session.deviceToken}`);
  }

  const res = await fetch(url, { ...init, headers });
  const body = (await res.json()) as T & {
    code?: string;
    message?: string;
    wipe_required?: boolean;
  };

  if (res.status === 401 && body.code === "DEVICE_REVOKED" && body.wipe_required && session) {
    // Immediate wipe on lost/stolen revocation + acknowledgement to server (MOB-006)
    const ackUrl = `${session.apiBaseUrl}/api/v1/mobile/devices/${session.deviceId}/wipe-ack`;
    const ackToken = session.deviceToken;
    store.wipeAll();
    try {
      await fetch(ackUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ackToken}`,
        },
        body: "{}",
      });
    } catch {
      // Cache already wiped locally
    }
    throw new Error("Device remotely revoked. All local school data has been wiped.");
  }

  if (res.status === 402) {
    store.setSyncPaused(
      body.message ?? "Cloud subscription expired. Sync paused; cached records stay readable.",
    );
    throw new Error(body.message ?? "Cloud subscription expired (read-only cache mode).");
  }

  if (res.status === 426) {
    const minVer = res.headers.get("X-Min-App-Version") ?? "newer";
    throw new Error(`App update required (minimum version ${minVer}).`);
  }

  if (!res.ok) {
    throw new Error(body.message ?? `Request failed (${res.status})`);
  }

  return body;
}

export const mobileApi = {
  async registerDevice(
    store: EncryptedMobileOfflineStore,
    input: {
      apiBaseUrl: string;
      institutionId: string;
      role: MobileStaffRole;
      userIdentifier: string;
      deviceLabel: string;
    },
  ): Promise<void> {
    const base = input.apiBaseUrl.replace(/\/$/, "");
    const res = await fetch(`${base}/api/v1/mobile/devices/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        institution_id: input.institutionId.trim(),
        device_fingerprint: `mob-${input.userIdentifier.trim()}-${Date.now()}`,
        platform: "mobile-android",
        role: input.role,
        user_identifier: input.userIdentifier.trim(),
        device_label: input.deviceLabel.trim(),
      }),
    });
    const data = (await res.json()) as {
      device_id?: string;
      device_token?: string;
      message?: string;
    };
    if (!res.ok || !data.device_id || !data.device_token) {
      throw new Error(data.message ?? `Registration failed (${res.status})`);
    }
    store.setSession({
      apiBaseUrl: base,
      institutionId: input.institutionId.trim(),
      deviceId: data.device_id,
      deviceToken: data.device_token,
      role: input.role,
      userIdentifier: input.userIdentifier.trim(),
      lowDataMode: true,
      syncPausedReason: null,
      lastPullCursor: 0,
    });
  },

  async syncNow(store: EncryptedMobileOfflineStore): Promise<{ pushed: number; pulled: number }> {
    const session = store.getSession();
    if (!session) throw new Error("Register device before syncing.");

    const pending = store.getPendingQueue();
    let pushed = 0;
    if (pending.length > 0) {
      const pushRes = await mobileFetchJson<{
        acked_change_ids: string[];
        conflicts: Array<{ change_id: string }>;
      }>(store, `${session.apiBaseUrl}/api/v1/sync/push`, {
        method: "POST",
        headers: {
          "Idempotency-Key": pending[0]?.change_id ?? session.deviceId,
        },
        body: JSON.stringify({
          installation_id: session.deviceId,
          mutations: pending.map((m) => ({
            change_id: m.change_id,
            entity_table: m.entity_table,
            entity_id: m.entity_id,
            operation: m.operation,
            expected_version: m.expected_version,
            payload_json: m.payload_json,
            payload_sha256: m.payload_sha256,
            occurred_at: m.occurred_at,
          })),
        }),
      });
      store.markSyncResult(
        pushRes.acked_change_ids,
        pushRes.conflicts.map((c) => c.change_id),
      );
      pushed = pushRes.acked_change_ids.length;
    }

    const limit = pullBatchLimit(session.lowDataMode);
    const pullRes = await mobileFetchJson<{
      changes: Array<{
        entity_table: string;
        entity_id: string;
        payload_json: Record<string, unknown>;
        occurred_at: string;
      }>;
      next_cursor: string;
    }>(
      store,
      `${session.apiBaseUrl}/api/v1/sync/pull?cursor=${session.lastPullCursor}&limit=${limit}`,
      { method: "GET" },
    );

    store.applyPulledChanges(pullRes.changes, Number(pullRes.next_cursor) || 0);
    store.setSyncPaused(null);
    return { pushed, pulled: pullRes.changes.length };
  },

  async listDevices(
    store: EncryptedMobileOfflineStore,
  ): Promise<{ devices: BoundDeviceRecord[] }> {
    const session = store.getSession();
    if (!session) throw new Error("Register device first.");
    return mobileFetchJson(store, `${session.apiBaseUrl}/api/v1/mobile/devices`, {
      method: "GET",
    });
  },

  async revokeDevice(
    store: EncryptedMobileOfflineStore,
    targetDeviceId: string,
    reason: string,
  ): Promise<void> {
    const session = store.getSession();
    if (!session) throw new Error("Register device first.");
    await mobileFetchJson(
      store,
      `${session.apiBaseUrl}/api/v1/mobile/devices/${targetDeviceId}/revoke`,
      {
        method: "POST",
        body: JSON.stringify({ reason }),
      },
    );
  },

  async queryAi(
    store: EncryptedMobileOfflineStore,
    input: { agent_code: string; edition_domain: string; prompt: string },
  ): Promise<MobileAiResponse> {
    const session = store.getSession();
    if (!session) throw new Error("Register device first.");
    return mobileFetchJson<MobileAiResponse>(
      store,
      `${session.apiBaseUrl}/api/v1/ai/query`,
      {
        method: "POST",
        headers: {
          "Idempotency-Key": `${session.deviceId}-${Date.now()}`,
        },
        body: JSON.stringify({
          agent_code: input.agent_code,
          edition_domain: input.edition_domain,
          prompt: input.prompt,
          user_consented: true,
          child_privacy_acknowledged: input.edition_domain === "early_childhood",
        }),
      },
    );
  },
};
