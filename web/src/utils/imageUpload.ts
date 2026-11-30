const MAX_IMAGE_FILE_BYTES = 15 * 1024 * 1024;

export function isUploadedDataImage(value: string): boolean {
  return value.trim().startsWith('data:image/');
}

export async function processDishImageFile(
  file: File,
  maxDimension = 800,
  quality = 0.78,
  options: { preserveTransparency?: boolean } = {}
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido (JPG, PNG o WebP).');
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

    const keepAlpha =
      Boolean(options.preserveTransparency) &&
      (file.type === 'image/png' || file.type === 'image/webp');

    if (keepAlpha) {
      ctx.clearRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      return canvas.toDataURL('image/png');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
