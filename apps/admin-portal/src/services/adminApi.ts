export type VendorRole =
  | "super_admin"
  | "finance_admin"
  | "support_agent"
  | "release_manager";

export interface VendorCredentials {
  baseUrl: string;
  adminToken: string;
  role: VendorRole;
  mfaVerified: boolean;
  operatorId: string;
}

export interface VendorDashboardKpis {
  institutions_count: number;
  active_licences_count: number;
  active_cloud_customers_count: number;
  active_ai_customers_count: number;
  pending_transfers_count: number;
  pending_invoices_count: number;
  cloud_revenue_minor: number;
  ai_revenue_minor: number;
  bundle_revenue_minor: number;
  total_revenue_minor: number;
  total_r2_bytes_used: number;
  school_data_access: string;
}

export interface VendorPackageItem {
  id: string;
  code: string;
  category: string;
  name: string;
  currency_code: string;
  monthly_price_minor: number;
  annual_price_minor: number;
  is_draft_pricing: boolean;
  is_active: boolean;
}

export interface VendorInvoiceItem {
  id: string;
  invoice_no: string;
  institution_id: string;
  package_code: string;
  billing_period: string;
  payment_channel: string;
  currency_code: string;
  total_minor: number;
  status: string;
  gateway_tx_ref: string | null;
  verified_by_vendor_user_id: string | null;
  created_at: string;
}

export interface VendorInstitutionItem {
  institution: {
    id: string;
    institution_code: string;
    name: string;
    country_code: string;
  };
  licences: Array<{
    id: string;
    licence_id_code: string;
    edition: string;
    student_capacity: number;
    status: string;
    transfers: Array<{
      id: string;
      status: string;
      transfer_type: string;
      reason: string;
    }>;
  }>;
  subscriptions: Array<{
    category: string;
    package_code: string;
    status: string;
  }>;
  storage_usage: {
    backup_bytes_used: number;
    document_bytes_used: number;
    quota_bytes: number;
  };
}

export interface VendorAuditItem {
  id: string;
  institution_id: string | null;
  event_type: string;
  actor_type: string;
  actor_identifier: string | null;
  metadata: Record<string, unknown>;
  occurred_at: string;
}

export function canPerformFinanceAction(
  role: VendorRole,
  mfaVerified: boolean,
): boolean {
  return mfaVerified && (role === "super_admin" || role === "finance_admin");
}

export function formatRevenueUgx(amountMinor: number): string {
  return `UGX ${amountMinor.toLocaleString("en-UG")}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function vendorHeaders(creds: VendorCredentials): HeadersInit {
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-Vendor-Admin-Token": creds.adminToken,
    "X-Vendor-Role": creds.role,
    "X-Vendor-Mfa-Verified": creds.mfaVerified ? "true" : "false",
  };
}

async function handleJson<T>(res: Response): Promise<T> {
  const data = (await res.json()) as T & { message?: string };
  if (!res.ok) {
    throw new Error(data.message ?? `Vendor Admin API failed (${res.status})`);
  }
  return data;
}

export const adminApi = {
  async getDashboard(creds: VendorCredentials): Promise<VendorDashboardKpis> {
    const res = await fetch(
      `${creds.baseUrl.replace(/\/$/, "")}/api/v1/admin/dashboard`,
      { headers: vendorHeaders(creds) },
    );
    return handleJson<VendorDashboardKpis>(res);
  },

  async listInstitutions(
    creds: VendorCredentials,
  ): Promise<{ items: VendorInstitutionItem[] }> {
    const res = await fetch(
      `${creds.baseUrl.replace(/\/$/, "")}/api/v1/admin/institutions`,
      { headers: vendorHeaders(creds) },
    );
    return handleJson<{ items: VendorInstitutionItem[] }>(res);
  },

  async issueInstitutionLicence(
    creds: VendorCredentials,
    payload: {
      name: string;
      edition: string;
      student_capacity: number;
      max_installations: number;
    },
  ): Promise<{ plain_licence_key: string; licence: { licence_id_code: string } }> {
    const res = await fetch(
      `${creds.baseUrl.replace(/\/$/, "")}/api/v1/institutions`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ...payload, country_code: "UG" }),
      },
    );
    return handleJson(res);
  },

  async approveTransfer(
    creds: VendorCredentials,
    transferId: string,
  ): Promise<void> {
    const res = await fetch(
      `${creds.baseUrl.replace(/\/$/, "")}/api/v1/licensing/transfers/${transferId}/approve`,
      {
        method: "POST",
        headers: vendorHeaders(creds),
        body: JSON.stringify({ vendor_user_id: creds.operatorId }),
      },
    );
    await handleJson(res);
  },

  async listBilling(
    creds: VendorCredentials,
  ): Promise<{ invoices: VendorInvoiceItem[]; packages: VendorPackageItem[] }> {
    const res = await fetch(
      `${creds.baseUrl.replace(/\/$/, "")}/api/v1/admin/invoices`,
      { headers: vendorHeaders(creds) },
    );
    return handleJson(res);
  },

  async verifyManualPayment(
    creds: VendorCredentials,
    invoiceId: string,
    referenceNote: string,
  ): Promise<void> {
    const res = await fetch(
      `${creds.baseUrl.replace(/\/$/, "")}/api/v1/admin/invoices/${invoiceId}/verify-manual`,
      {
        method: "POST",
        headers: vendorHeaders(creds),
        body: JSON.stringify({
          vendor_user_id: creds.operatorId,
          reference_note: referenceNote,
        }),
      },
    );
    await handleJson(res);
  },

  async refundInvoice(
    creds: VendorCredentials,
    invoiceId: string,
    reason: string,
  ): Promise<void> {
    const res = await fetch(
      `${creds.baseUrl.replace(/\/$/, "")}/api/v1/admin/invoices/${invoiceId}/refund`,
      {
        method: "POST",
        headers: vendorHeaders(creds),
        body: JSON.stringify({
          vendor_user_id: creds.operatorId,
          reason,
        }),
      },
    );
    await handleJson(res);
  },

  async updatePackagePrice(
    creds: VendorCredentials,
    code: string,
    monthlyPriceMinor: number,
  ): Promise<void> {
    const res = await fetch(
      `${creds.baseUrl.replace(/\/$/, "")}/api/v1/admin/packages/${code}`,
      {
        method: "PATCH",
        headers: vendorHeaders(creds),
        body: JSON.stringify({
          monthly_price_minor: monthlyPriceMinor,
          annual_price_minor: monthlyPriceMinor * 10,
          vendor_user_id: creds.operatorId,
        }),
      },
    );
    await handleJson(res);
  },

  async listAuditLogs(
    creds: VendorCredentials,
  ): Promise<{ items: VendorAuditItem[] }> {
    const res = await fetch(
      `${creds.baseUrl.replace(/\/$/, "")}/api/v1/admin/audit-logs`,
      { headers: vendorHeaders(creds) },
    );
    return handleJson<{ items: VendorAuditItem[] }>(res);
  },
};
