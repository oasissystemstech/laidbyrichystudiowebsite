export interface OptimizedImagePayload {
  originalName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  dataBase64: string;
}

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export async function optimizeImageFile(
  file: File,
  maxDimension = 1600,
  quality = 0.86
): Promise<OptimizedImagePayload> {
  const fileType = file.type.toLowerCase();
  if (!ACCEPTED_TYPES.has(fileType)) {
    throw new Error('Please choose a JPG, JPEG, PNG, or WebP image.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image must be smaller than 15 MB before optimization.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });

  // Preserve PNG transparency when PNG, otherwise convert/optimize cleanly
  const targetMime: 'image/jpeg' | 'image/png' | 'image/webp' =
    fileType === 'image/png' ? 'image/png' : fileType === 'image/webp' ? 'image/webp' : 'image/jpeg';

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid image data.'));
    image.src = dataUrl;
  });

  let width = img.naturalWidth;
  let height = img.naturalHeight;
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height / width) * maxDimension);
      width = maxDimension;
    } else {
      width = Math.round((width / height) * maxDimension);
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is unavailable in this browser.');
  }

  ctx.drawImage(img, 0, 0, width, height);
  const outputUrl = canvas.toDataURL(targetMime, quality);

  return {
    originalName: file.name,
    mimeType: targetMime,
    dataBase64: outputUrl,
  };
}
