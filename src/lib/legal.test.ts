import { getLegalConfig } from "./legal";

describe("getLegalConfig (F-21)", () => {
  it("returns nulls when no legal or contact env vars are configured", () => {
    expect(getLegalConfig({})).toEqual({
      entityName: null,
      address: null,
      legalEmail: null,
      privacyEmail: null,
    });
  });

  it("falls back to NEXT_PUBLIC_CONTACT_EMAIL for legal and privacy contacts", () => {
    expect(
      getLegalConfig({
        NEXT_PUBLIC_CONTACT_EMAIL: "hello@acme-heat.example",
        NEXT_PUBLIC_LEGAL_ENTITY_NAME: "Acme Heat GmbH",
      }),
    ).toEqual({
      entityName: "Acme Heat GmbH",
      address: null,
      legalEmail: "hello@acme-heat.example",
      privacyEmail: "hello@acme-heat.example",
    });
  });

  it("prefers explicit NEXT_PUBLIC_LEGAL_EMAIL and NEXT_PUBLIC_PRIVACY_EMAIL", () => {
    expect(
      getLegalConfig({
        NEXT_PUBLIC_CONTACT_EMAIL: "hello@acme.example",
        NEXT_PUBLIC_LEGAL_EMAIL: "legal@acme.example",
        NEXT_PUBLIC_PRIVACY_EMAIL: "privacy@acme.example",
        NEXT_PUBLIC_LEGAL_ADDRESS: "123 Main St",
      }),
    ).toEqual({
      entityName: null,
      address: "123 Main St",
      legalEmail: "legal@acme.example",
      privacyEmail: "privacy@acme.example",
    });
  });
});
