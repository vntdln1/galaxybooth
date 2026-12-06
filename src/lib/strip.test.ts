import { describe, expect, it } from "vitest";
import { canAdvance, isImageSource, nextPhotoSlots, stripSizeNumber } from "./strip";

describe("strip size for Supabase", () => {
  it("sends an integer smallint rather than the UI labels", () => {
    expect(stripSizeNumber("three")).toBe(3);
    expect(stripSizeNumber("four")).toBe(4);
  });
});

describe("nextPhotoSlots", () => {
  it("adds a new photo until the selected strip is full", () => {
    expect(nextPhotoSlots([], "four")).toHaveLength(1);
    expect(nextPhotoSlots(["a", "b", "c"], "four")).toEqual([
      "a",
      "b",
      "c",
      "placeholder-4",
    ]);
  });

  it("does not add a fifth photo to a four-shot strip", () => {
    expect(nextPhotoSlots(["a", "b", "c", "d"], "four")).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });
});

describe("canAdvance", () => {
  it("requires every slot to be filled before styling", () => {
    expect(canAdvance(["a", "b", "c"], "four")).toBe(false);
    expect(canAdvance(["a", "b", "c", "d"], "four")).toBe(true);
    expect(canAdvance(["a", "b", "c"], "three")).toBe(true);
  });
});

describe("isImageSource", () => {
  it("recognizes browser image URLs and rejects demo slots", () => {
    expect(isImageSource("blob:https://lumina.local/abc")).toBe(true);
    expect(isImageSource("data:image/jpeg;base64,abc")).toBe(true);
    expect(isImageSource("demo-1")).toBe(false);
  });
});
