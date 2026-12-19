import { describe, expect, it } from "vitest";
import { isAuthorized } from "./cron-routes.js";

describe("isAuthorized", () => {
  it("accepts the exact bearer secret", () => {
    expect(isAuthorized("Bearer s3cret-value", "s3cret-value")).toBe(true);
  });

  it("rejects a wrong, missing or malformed secret", () => {
    expect(isAuthorized("Bearer s3cret-valuX", "s3cret-value")).toBe(false);
    expect(isAuthorized("Bearer short", "s3cret-value")).toBe(false);
    expect(isAuthorized(undefined, "s3cret-value")).toBe(false);
    expect(isAuthorized("s3cret-value", "s3cret-value")).toBe(false);
  });

  it("stays closed when no secret is configured", () => {
    expect(isAuthorized("Bearer ", "")).toBe(false);
  });
});
