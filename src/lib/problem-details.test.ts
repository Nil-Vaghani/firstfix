import { problemResponse } from "./errors";

describe("RFC 9457 problemResponse", () => {
  it("returns application/problem+json with standard fields and validation errors", async () => {
    const res = problemResponse({
      status: 422,
      detail: "Validation failed",
      instance: "/api/register",
      errors: [{ field: "email", message: "Invalid email address" }],
    });

    expect(res.status).toBe(422);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");

    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toMatchObject({
      type: "about:blank",
      title: "Unprocessable Content",
      status: 422,
      detail: "Validation failed",
      instance: "/api/register",
      errors: [{ field: "email", message: "Invalid email address" }],
    });
  });

  it("never leaks stack traces or internal fields by default", async () => {
    const res = problemResponse({
      status: 500,
      detail: "An unexpected error occurred",
    });
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.stack).toBeUndefined();
    expect(body.status).toBe(500);
    expect(body.title).toBe("Internal Server Error");
  });
});
