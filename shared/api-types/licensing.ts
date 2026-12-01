export type EducationEdition =
  | "early_childhood"
  | "primary"
  | "secondary"
  | "higher_ed";

export type LicenceEditionScope = EducationEdition | "institution_suite";

export interface LicenceCertificate {
  schema_version: number;
  licence_id: string;
  institution_id: string;
  installation_id: string;
  device_fingerprint_hash: string;
  edition: LicenceEditionScope;
  enabled_editions: EducationEdition[];
  licence_type: "perpetual";
  student_capacity: number;
  max_installations: number;
  updates: "lifetime";
  modules: string[];
  issued_at: string;
  key_id: string;
}

export interface SignedLicenceEnvelope {
  certificate: LicenceCertificate;
  signature: string;
}

export interface OfflineActivationRequestFile {
  schema_version: number;
  licence_key: string;
  institution_name: string;
  installation_id: string;
  device_fingerprint_hash: string;
  machine_label: string;
  generated_at: string;
}

export interface OnlineActivationRequest {
  licence_key: string;
  institution_name: string;
  installation_id: string;
  device_fingerprint_hash: string;
  machine_label?: string;
}

export interface ActivationResponse {
  licence_envelope: SignedLicenceEnvelope;
  installation_token: string;
}

export interface TransferRequest {
  licence_id: string;
  from_installation_id: string;
  transfer_type: "voluntary_release" | "damaged_pc_recovery";
  reason: string;
}

export interface TransferStatus {
  transfer_id: string;
  status: "released" | "pending_vendor_approval" | "approved" | "rejected";
}

export interface EntitlementSnapshotResponse {
  licence: {
    licence_id: string;
    edition: LicenceEditionScope;
    student_capacity: number;
    max_installations: number;
    updates: "lifetime";
  };
  cloud: {
    status: "none" | "active" | "grace_period" | "expired";
    package_code: string;
    sync_enabled: boolean;
    mobile_access_included: boolean;
    storage_limit_bytes: number;
    grace_ends_at: string | null;
  };
  ai: {
    status: "none" | "active" | "suspended" | "expired";
    package_code: string;
    enabled_agents: string[];
    credits_remaining: number;
  };
}
