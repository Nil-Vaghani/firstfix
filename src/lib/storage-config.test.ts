import { resolveStorageConfig, isStorageConfigComplete } from "./storage";

describe("resolveStorageConfig (S3-compatible & R2 fallback)", () => {
  it("resolves generic S3 variables for MinIO / AWS S3", () => {
    const cfg = resolveStorageConfig({
      S3_ENDPOINT: "http://minio:9000/",
      S3_REGION: "eu-central-1",
      S3_ACCESS_KEY_ID: "minio-key",
      S3_SECRET_ACCESS_KEY: "minio-secret",
      S3_BUCKET_NAME: "firstfix",
      S3_FORCE_PATH_STYLE: "true",
      S3_PUBLIC_HOST: "https://cdn.example.com",
    });

    expect(cfg).toEqual({
      endpoint: "http://minio:9000",
      region: "eu-central-1",
      accessKeyId: "minio-key",
      secretAccessKey: "minio-secret",
      bucket: "firstfix",
      forcePathStyle: true,
      publicHost: "https://cdn.example.com",
    });
    expect(isStorageConfigComplete(cfg)).toBe(true);
  });

  it("falls back to legacy R2_* variables when S3_* are omitted", () => {
    const cfg = resolveStorageConfig({
      R2_ACCOUNT_ID: "acct123",
      R2_ACCESS_KEY_ID: "r2-key",
      R2_SECRET_ACCESS_KEY: "r2-sec",
      R2_BUCKET_NAME: "r2-bucket",
    });

    expect(cfg.endpoint).toBe("https://acct123.r2.cloudflarestorage.com");
    expect(cfg.region).toBe("auto");
    expect(cfg.forcePathStyle).toBe(false);
    expect(cfg.bucket).toBe("r2-bucket");
    expect(isStorageConfigComplete(cfg)).toBe(true);
  });

  it("returns incomplete when required fields are missing", () => {
    const cfg = resolveStorageConfig({ S3_ENDPOINT: "http://localhost:9000" });
    expect(isStorageConfigComplete(cfg)).toBe(false);
  });
});
