export interface PortalInstitution {
  id: string;
  institution_code: string;
  name: string;
  country_code: string;
  contact_email: string | null;
}

export interface PortalInstallation {
  id: string;
  installation_id: string;
  machine_label: string | null;
  activation_mode: string;
  status: string;
  activation_date: string;
  last_seen_at: string | null;
}

export interface PortalTransfer {
  id: string;
  from_installation_id: string;
  transfer_type: string;
  status: string;
  reason: string;
  created_at: string;
}

export interface PortalLicence {
  id: string;
  licence_id_code: string;
  edition: string;
  enabled_editions: string[];
  student_capacity: number;
  max_installations: number;
  licence_type: string;
  updates: string;
  status: string;
  issued_at: string;
  modules: Array<{ module_code: string }>;
  installations: PortalInstallation[];
  transfers: PortalTransfer[];
}

export interface PortalOverviewResponse {
  institution: PortalInstitution;
  licences: PortalLicence[];
}

export interface SignedLicenceEnvelope {
  certificate: {
    schema_version: number;
    licence_id: string;
    institution_id: string;
    installation_id: string;
    device_fingerprint_hash: string;
    edition: string;
    enabled_editions: string[];
    licence_type: "perpetual";
    student_capacity: number;
    max_installations: number;
    updates: "lifetime";
    modules: string[];
    issued_at: string;
    key_id: string;
  };
  signature: string;
}

export interface PortalReleaseManifest {
  version: string;
  channel: "stable" | "beta" | string;
  platform: string;
  min_os: string;
  min_schema_version: number;
  download_url: string;
  sha256: string;
  size_bytes: number;
  release_notes_md: string;
  published_at: string;
  key_id: string;
  signature: string;
}

export function buildReleasesListUrl(
  baseUrl: string,
  channel?: "stable" | "beta",
): string {
  const root = `${baseUrl.replace(/\/$/, "")}/api/v1/updates/releases`;
  return channel ? `${root}?channel=${encodeURIComponent(channel)}` : root;
}

export interface CommercialPackage {
  id: string;
  code: string;
  category: "cloud" | "ai" | "bundle" | string;
  name: string;
  currency_code: string;
  monthly_price_minor: number;
  annual_price_minor: number;
  ai_credits_included: number;
  is_draft_pricing: boolean;
}

export interface BillingInvoice {
  id: string;
  invoice_no: string;
  package_code: string;
  billing_period: string;
  payment_channel: string;
  currency_code: string;
  subtotal_minor: number;
  proration_credit_minor: number;
  tax_minor: number;
  total_minor: number;
  status: string;
  gateway_tx_ref: string | null;
  checkout_url: string | null;
  created_at: string;
}

export interface SubscriptionSummary {
  category: "cloud" | "ai" | string;
  package_code: string;
  status: string;
  expires_at: string | null;
  storage_limit_bytes?: number;
  credits_remaining?: number;
}

export function formatUgx(amountMinor: number, currency = "UGX"): string {
  return `${currency} ${amountMinor.toLocaleString("en-UG")}`;
}

export function validateOfflineRequestPayload(rawJson: string): {
  valid: boolean;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (
      typeof parsed.licence_key !== "string" ||
      typeof parsed.institution_name !== "string" ||
      typeof parsed.installation_id !== "string" ||
      typeof parsed.device_fingerprint_hash !== "string"
    ) {
      return {
        valid: false,
        error:
          "Missing required .emp-req fields (licence_key, institution_name, installation_id, device_fingerprint_hash).",
      };
    }
    return { valid: true };
  } catch {
    return { valid: false, error: "Input is not valid JSON." };
  }
}

async function handleJson<T>(res: Response): Promise<T> {
  const data = (await res.json()) as T & { message?: string };
  if (!res.ok) {
    throw new Error(data.message ?? `Request failed (${res.status})`);
  }
  return data;
}

export const portalApi = {
  async lookupInstitution(
    baseUrl: string,
    institutionIdOrCode: string,
  ): Promise<PortalOverviewResponse> {
    const res = await fetch(
      `${baseUrl.replace(/\/$/, "")}/api/v1/licensing/institutions/${encodeURIComponent(institutionIdOrCode.trim())}`,
    );
    return handleJson<PortalOverviewResponse>(res);
  },

  async createDemoInstitution(
    baseUrl: string,
    payload: {
      name: string;
      edition: string;
      student_capacity: number;
      max_installations: number;
    },
  ): Promise<{
    institution: PortalInstitution;
    licence: PortalLicence;
    plain_licence_key: string;
  }> {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/api/v1/institutions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ ...payload, country_code: "UG" }),
    });
    return handleJson(res);
  },

  async activateOffline(
    baseUrl: string,
    requestPayloadJson: string,
  ): Promise<SignedLicenceEnvelope> {
    const res = await fetch(
      `${baseUrl.replace(/\/$/, "")}/api/v1/licensing/offline-activate`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ request_payload_json: requestPayloadJson }),
      },
    );
    return handleJson<SignedLicenceEnvelope>(res);
  },

  async requestTransfer(
    baseUrl: string,
    payload: {
      licence_id: string;
      from_installation_id: string;
      transfer_type: "voluntary_release" | "damaged_pc_recovery";
      reason: string;
    },
  ): Promise<{ transfer_id: string; status: string }> {
    const res = await fetch(
      `${baseUrl.replace(/\/$/, "")}/api/v1/licensing/transfers`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      },
    );
    return handleJson(res);
  },

  async listReleases(
    baseUrl: string,
    channel?: "stable" | "beta",
  ): Promise<{ items: PortalReleaseManifest[] }> {
    const res = await fetch(buildReleasesListUrl(baseUrl, channel));
    return handleJson<{ items: PortalReleaseManifest[] }>(res);
  },

  async listPackages(baseUrl: string): Promise<{ packages: CommercialPackage[] }> {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/api/v1/billing/packages`);
    return handleJson<{ packages: CommercialPackage[] }>(res);
  },

  async listInvoices(
    baseUrl: string,
    institutionId: string,
  ): Promise<{ invoices: BillingInvoice[] }> {
    const res = await fetch(
      `${baseUrl.replace(/\/$/, "")}/api/v1/billing/invoices?institution_id=${encodeURIComponent(institutionId)}`,
    );
    return handleJson<{ invoices: BillingInvoice[] }>(res);
  },

  async listSubscriptions(
    baseUrl: string,
    institutionId: string,
  ): Promise<{ subscriptions: SubscriptionSummary[] }> {
    const res = await fetch(
      `${baseUrl.replace(/\/$/, "")}/api/v1/billing/subscriptions?institution_id=${encodeURIComponent(institutionId)}`,
    );
    return handleJson<{ subscriptions: SubscriptionSummary[] }>(res);
  },

  async createInvoice(
    baseUrl: string,
    payload: {
      institution_id: string;
      package_code: string;
      billing_period: "monthly" | "annual";
      payment_channel: "mobile_money" | "bank_transfer";
    },
  ): Promise<BillingInvoice> {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/api/v1/billing/invoices`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<BillingInvoice>(res);
  },
};
