import { sendEmail, sendPasswordResetEmail } from "./email";

describe("sendEmail timeouts and retries", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv, RESEND_API_KEY: "re_test_123" };
    jest.restoreAllMocks();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("retries transient 5xx responses and succeeds", async () => {
    const fetchSpy = jest
      .spyOn(global, "fetch")
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "unavailable" } as Response)
      .mockResolvedValueOnce({ ok: true, status: 200, text: async () => "" } as Response);

    await sendEmail({ to: "user@example.com", subject: "Test", html: "<p>Hi</p>" });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it("does not retry non-retryable 400 client errors", async () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const fetchSpy = jest
      .spyOn(global, "fetch")
      .mockResolvedValueOnce({ ok: false, status: 400, text: async () => "bad request" } as Response);

    await expect(
      sendEmail({ to: "user@example.com", subject: "Test", html: "<p>Hi</p>" }),
    ).rejects.toThrow("Email send failed (400)");

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();
  });

  it("HTML-escapes user name and fails closed in production when NEXT_PUBLIC_APP_URL is unset", async () => {
    const fetchSpy = jest
      .spyOn(global, "fetch")
      .mockResolvedValue({ ok: true, status: 200, text: async () => "" } as Response);

    process.env.NEXT_PUBLIC_APP_URL = "https://firstfix.app";
    await sendPasswordResetEmail("user@example.com", "tok-1", '<script>alert(1)</script>');

    const callBody = JSON.parse((fetchSpy.mock.calls[0][1] as RequestInit).body as string) as {
      html: string;
    };
    expect(callBody.html).not.toContain("<script>");
    expect(callBody.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");

    delete process.env.NEXT_PUBLIC_APP_URL;
    process.env.VERCEL_ENV = "production";
    await expect(sendPasswordResetEmail("user@example.com", "tok-1", "User")).rejects.toThrow(
      "NEXT_PUBLIC_APP_URL is required in production",
    );
  });
});
