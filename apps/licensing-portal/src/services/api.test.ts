import { describe, expect, it } from "vitest";
import { buildReleasesListUrl, formatUgx, validateOfflineRequestPayload } from "./api";

describe("Customer Licensing Portal helpers", () => {
  it("validates complete .emp-req JSON payloads", () => {
    const valid = validateOfflineRequestPayload(
      JSON.stringify({
        schema_version: 1,
        licence_key: "EMP-UG-1234-5678-90AB",
        institution_name: "Greenhill Schools",
        installation_id: "01936d2b-1102-7a01-8844-112233445566",
        device_fingerprint_hash: "sha256:abc",
      }),
    );
    expect(valid.valid).toBe(true);
  });

  it("rejects malformed or incomplete .emp-req payloads", () => {
    expect(validateOfflineRequestPayload("{bad json").valid).toBe(false);
    expect(validateOfflineRequestPayload("{}").valid).toBe(false);
  });

  it("builds release listing URLs cleanly", () => {
    expect(buildReleasesListUrl("https://api.emp.example/")).toBe(
      "https://api.emp.example/api/v1/updates/releases",
    );
    expect(buildReleasesListUrl("https://api.emp.example", "stable")).toBe(
      "https://api.emp.example/api/v1/updates/releases?channel=stable",
    );
  });

  it("formats UGX commercial amounts consistently", () => {
    expect(formatUgx(245000)).toContain("UGX");
    expect(formatUgx(245000)).toContain("245");
  });
});
