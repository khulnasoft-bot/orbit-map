export interface ImageExportOptions {
  readonly type?: 'image/png' | 'image/jpeg' | 'image/webp';
  readonly quality?: number;
}

export function exportCanvasImage(
  canvas: HTMLCanvasElement,
  options: ImageExportOptions = {},
): Promise<Blob> {
  const type = options.type ?? 'image/png';
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(type))
    return Promise.reject(new TypeError(`Unsupported image type: ${type}`));
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas export failed. The canvas may be tainted or unsupported.'));
      },
      type,
      options.quality,
    );
  });
}
