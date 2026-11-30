export function profileVisibleBounds(
  width: number,
  height: number,
  pixels: Uint8ClampedArray,
) {
  let left = width,
    top = height,
    right = -1,
    bottom = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (pixels[(y * width + x) * 4 + 3] > 0) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
  return right < left
    ? null
    : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}
// Display-only: older square assets include transparent padding. Trim that padding
// before object-fit:cover; keep the persisted image and editor preview unchanged.
export async function frameShopProfile(blob: Blob): Promise<Blob> {
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(blob);
    if (bitmap.width > 512 || bitmap.height > 512) return blob;
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d');
    if (!context) return blob;
    context.drawImage(bitmap, 0, 0);
    const bounds = profileVisibleBounds(
      bitmap.width,
      bitmap.height,
      context.getImageData(0, 0, bitmap.width, bitmap.height).data,
    );
    if (
      !bounds ||
      (bounds.width === bitmap.width && bounds.height === bitmap.height)
    )
      return blob;
    const output = document.createElement('canvas');
    output.width = bounds.width;
    output.height = bounds.height;
    const target = output.getContext('2d');
    if (!target) return blob;
    target.drawImage(
      bitmap,
      bounds.x,
      bounds.y,
      bounds.width,
      bounds.height,
      0,
      0,
      bounds.width,
      bounds.height,
    );
    return await new Promise<Blob>((resolve) =>
      output.toBlob((value) => resolve(value ?? blob), 'image/png'),
    );
  } catch {
    return blob;
  } finally {
    bitmap?.close();
  }
}
