import { describe, expect, it } from "vitest";
import { buildTrakteerPaymentUrl, pendingOrderIsActive } from "./trakteer-checkout";

describe("Trakteer handoff", () => {
  it("prefills the Galaxy order reference and exactly one Rp5.000 unit", () => {
    const url = new URL(buildTrakteerPaymentUrl("A1B2C3D4"));
    expect(url.origin + url.pathname).toBe("https://trakteer.id/vnmr0day");
    expect(url.searchParams.get("open")).toBe("true");
    expect(url.searchParams.get("quantity")).toBe("1");
    expect(url.searchParams.get("supporter_message")).toBe("GALAXY-A1B2C3D4");
  });

  it("stops offering payment after the order expires", () => {
    const now = Date.parse("2026-12-07T08:00:00Z");
    expect(pendingOrderIsActive("2026-12-07T08:00:01Z", now)).toBe(true);
    expect(pendingOrderIsActive("2026-12-07T08:00:00Z", now)).toBe(false);
    expect(pendingOrderIsActive("", now)).toBe(false);
  });
  it("rejects missing or malformed reference instead of showing a generic donation page", () => {
    expect(() => buildTrakteerPaymentUrl("")).toThrow();
    expect(() => buildTrakteerPaymentUrl("A1 B2")).toThrow();
  });
});
