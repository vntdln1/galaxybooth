import { describe, expect, it } from "vitest";
import { entitlementLabel, fitInside, downloadReady, frameTreatment } from "./booth-presentation";

describe("Galaxy mobile export", () => {
  it("shows countdown for an active day pass", () => {
    expect(entitlementLabel([{ benefit: "day_pass", pass_expires_at: "2026-12-07T12:00:00Z", remaining_free_exports: 0 }], Date.parse("2026-12-06T12:00:00Z"))).toBe("Gratis 24j 00m 00d");
    expect(entitlementLabel([{ benefit: "day_pass", pass_expires_at: "2026-12-06T11:59:59Z", remaining_free_exports: 0 }], Date.parse("2026-12-06T12:00:00Z"))).toBeNull();
  });
  it("shows and decreases available credits from server state", () => {
    expect(entitlementLabel([{ benefit: "credits", pass_expires_at: null, remaining_free_exports: 5 }], 0)).toBe("Gratis 5x tersisa");
    expect(entitlementLabel([{ benefit: "credits", pass_expires_at: null, remaining_free_exports: 4 }], 0)).toBe("Gratis 4x tersisa");
  });
  it("keeps a landscape frame upright and contained in a portrait slot", () => {
    expect(fitInside(1920, 1080, 744, 420)).toEqual({ x: 0, y: 0.75, width: 744, height: 418.5 });
    expect(fitInside(1080, 1920, 744, 420)).toEqual({ x: 253.875, y: 0, width: 236.25, height: 420 });
  });
  it("maps each strip design to a distinct export frame", () => {
    expect(frameTreatment("lunar")).toEqual({ border: "double", radius: 0 });
    expect(frameTreatment("orbit")).toEqual({ border: "dashed", radius: 36 });
    expect(new Set(["nebula", "lunar", "aurora", "cosmic", "orbit", "stardust", "nova", "void"].map(frameTreatment).map((style) => JSON.stringify(style))).size).toBe(8);
  });
  it("does not expose the download until authorized export file exists", () => {
    expect(downloadReady(false, "blob:any")).toBe(false);
    expect(downloadReady(true, "")).toBe(false);
    expect(downloadReady(true, "blob:any")).toBe(true);
  });
});
