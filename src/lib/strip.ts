export type StripSize = "three" | "four";

const sizeFor = (stripSize: StripSize) => (stripSize === "three" ? 3 : 4);

export function nextPhotoSlots(
  photos: string[],
  stripSize: StripSize,
): string[] {
  const limit = sizeFor(stripSize);

  if (photos.length >= limit) {
    return photos;
  }

  return [...photos, `placeholder-${photos.length + 1}`];
}

export function canAdvance(photos: string[], stripSize: StripSize): boolean {
  return photos.length >= sizeFor(stripSize);
}

export function isImageSource(photo: string): boolean {
  return photo.startsWith("blob:") || photo.startsWith("data:image/");
}
