const MAX_IMAGE_FILE_BYTES = 15 * 1024 * 1024;
const DEFAULT_MAX_LOGO_DATA_BYTES = 180 * 1024;
const DEFAULT_MAX_PHOTO_DATA_BYTES = 340 * 1024;

export function isUploadedDataImage(value: string): boolean {
  return value.trim().startsWith('data:image/');
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const trimmed = dataUrl.trim();
  if (!trimmed.startsWith('data:')) return 0;
  const commaIdx = trimmed.indexOf(',');
  if (commaIdx === -1) return trimmed.length;
  const header = trimmed.slice(0, commaIdx);
  const payload = trimmed.slice(commaIdx + 1);
  if (header.includes(';base64')) {
    const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
    return Math.max(0, Math.floor((payload.length * 3) / 4) - padding);
  }
  return payload.length;
}

export function formatImageSizeLabel(value: string): string {
  if (!isUploadedDataImage(value)) return '';
  const bytes = estimateDataUrlBytes(value);
  if (bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${kb} KB`;
}

export function isSupportedImageFile(file: Pick<File, 'type' | 'name'>): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  const lower = (file.name || '').toLowerCase();
  return /\.(png|jpe?g|webp|gif|svg|avif|bmp|ico)$/i.test(lower);
}

function renderImageToCanvas(
  img: HTMLImageElement,
  maxDimension: number,
  preserveTransparency: boolean,
  mimeType: 'image/webp' | 'image/png' | 'image/jpeg',
  quality: number
): string {
  const sourceWidth = img.naturalWidth || img.width || maxDimension;
  const sourceHeight = img.naturalHeight || img.height || maxDimension;
  const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
  const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
  const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tu navegador no permite procesar imágenes.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (preserveTransparency && mimeType !== 'image/jpeg') {
    ctx.clearRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
  }

  if (mimeType === 'image/png') {
    return canvas.toDataURL('image/png');
  }
  return canvas.toDataURL(mimeType, quality);
}

async function loadImageElementFromFile(file: File): Promise<{
  img: HTMLImageElement;
  cleanup: () => void;
}> {
  if (!isSupportedImageFile(file)) {
    throw new Error('Selecciona un archivo de imagen válido (PNG, JPG, WebP o SVG).');
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    throw new Error('La imagen supera el tamaño máximo permitido de 15 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
      element.src = objectUrl;
    });
    return {
      img,
      cleanup: () => URL.revokeObjectURL(objectUrl)
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export async function processLogoImageFile(
  file: File,
  options: { maxDimension?: number; maxBytes?: number; quality?: number } = {}
): Promise<string> {
  const initialMaxDim = options.maxDimension ?? 420;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_LOGO_DATA_BYTES;
  const initialQuality = options.quality ?? 0.9;

  const { img, cleanup } = await loadImageElementFromFile(file);
  try {
    const isTransparentCandidate =
      file.type === 'image/png' ||
      file.type === 'image/webp' ||
      file.type === 'image/svg+xml' ||
      file.type === 'image/gif' ||
      /\.(png|webp|svg|gif)$/i.test(file.name || '');

    // Try WebP first (supports alpha transparency + much smaller than PNG)
    let currentDim = initialMaxDim;
    let currentQuality = initialQuality;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const preferredMime: 'image/webp' | 'image/jpeg' = isTransparentCandidate
        ? 'image/webp'
        : 'image/jpeg';
      let result = renderImageToCanvas(
        img,
        currentDim,
        isTransparentCandidate,
        preferredMime,
        currentQuality
      );

      // Safari/older canvas fallback if webp isn't encoded
      if (preferredMime === 'image/webp' && !result.startsWith('data:image/webp')) {
        result = renderImageToCanvas(
          img,
          Math.min(currentDim, 280),
          true,
          'image/png',
          1
        );
      }

      if (result.length <= maxBytes) {
        return result;
      }

      currentQuality = Math.max(0.55, currentQuality - 0.12);
      currentDim = Math.max(180, Math.round(currentDim * 0.8));
    }

    return renderImageToCanvas(
      img,
      192,
      isTransparentCandidate,
      isTransparentCandidate ? 'image/webp' : 'image/jpeg',
      0.72
    );
  } finally {
    cleanup();
  }
}

export async function processDishImageFile(
  file: File,
  maxDimension = 800,
  quality = 0.78,
  options: { preserveTransparency?: boolean } = {}
): Promise<string> {
  if (options.preserveTransparency) {
    return processLogoImageFile(file, {
      maxDimension: Math.min(maxDimension, 512),
      quality: Math.max(0.84, quality)
    });
  }

  const { img, cleanup } = await loadImageElementFromFile(file);
  try {
    let currentDim = maxDimension;
    let currentQuality = quality;

    for (let attempt = 0; attempt < 4; attempt += 1) {
      const result = renderImageToCanvas(img, currentDim, false, 'image/jpeg', currentQuality);
      if (result.length <= DEFAULT_MAX_PHOTO_DATA_BYTES) {
        return result;
      }
      currentQuality = Math.max(0.55, currentQuality - 0.1);
      currentDim = Math.max(480, Math.round(currentDim * 0.85));
    }

    return renderImageToCanvas(img, 540, false, 'image/jpeg', 0.65);
  } finally {
    cleanup();
  }
}
