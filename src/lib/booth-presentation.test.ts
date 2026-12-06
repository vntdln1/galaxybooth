import { describe, expect, it } from "vitest";
import { entitlementLabel, fitInside, downloadReady, frameTreatment, rotateDimensions, captureQuarterTurns, scaledPhotoSize, claimPreparedExport, safeErrorMessage } from "./booth-presentation";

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
  it("rotates sideways camera frames without squeezing their aspect ratio", () => {
    expect(rotateDimensions(1280, 720, 1)).toEqual({ width: 720, height: 1280 });
    expect(rotateDimensions(1280, 720, 2)).toEqual({ width: 1280, height: 720 });
    expect(rotateDimensions(720, 1280, 3)).toEqual({ width: 1280, height: 720 });
  });
  it("counters the device orientation for camera captures", () => {
    expect(captureQuarterTurns(0)).toBe(0);
    expect(captureQuarterTurns(90)).toBe(3);
    expect(captureQuarterTurns(270)).toBe(1);
    expect(captureQuarterTurns(180)).toBe(2);
  });
  it("downscales large phone uploads without stretching them", () => {
    expect(scaledPhotoSize(4032, 3024, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(scaledPhotoSize(720, 1280, 1600)).toEqual({ width: 720, height: 1280 });
  });
  it("never spends a free credit when rendering the PNG fails", async () => {
    let claimed = 0;
    await expect(claimPreparedExport(async () => { throw new Error("canvas failed"); }, async () => { claimed++; return { granted: true }; }, () => undefined)).rejects.toThrow("canvas failed");
    expect(claimed).toBe(0);
  });
  it("only publishes a prepared file when the server grants the credit", async () => {
    const events: string[] = [];
    const result = await claimPreparedExport(async () => { events.push("render"); return new Blob(["png"]); }, async () => { events.push("claim"); return { granted: true }; }, () => { events.push("publish"); });
    expect(result.granted).toBe(true);
    expect(events).toEqual(["render", "claim", "publish"]);
  });
  it("shows Supabase RPC errors instead of hiding them behind a generic toast", () => {
    expect(safeErrorMessage({ message: "room quota exceeded" }, "gagal")).toBe("room quota exceeded");
    expect(safeErrorMessage(null, "gagal")).toBe("gagal");
  });
  it("does not expose the download until authorized export file exists", () => {
    expect(downloadReady(false, "blob:any")).toBe(false);
    expect(downloadReady(true, "")).toBe(false);
    expect(downloadReady(true, "blob:any")).toBe(true);
  });
});
