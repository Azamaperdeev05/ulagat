/**
 * Converts common share links (e.g. Google Drive) into direct image URLs.
 */
export function normalizeImageUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Google Drive: https://drive.google.com/file/d/FILE_ID/view...
  const driveFileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveFileMatch) {
    return `https://lh3.googleusercontent.com/d/${driveFileMatch[1]}`;
  }

  // Google Drive: https://drive.google.com/open?id=FILE_ID or uc?id=FILE_ID
  const driveIdMatch = trimmed.match(/drive\.google\.com\/(?:open|uc)\?.*id=([a-zA-Z0-9_-]+)/);
  if (driveIdMatch) {
    return `https://lh3.googleusercontent.com/d/${driveIdMatch[1]}`;
  }

  return trimmed;
}

/**
 * Compresses an image file in the browser using Canvas so it fits comfortably
 * inside a Firestore document (< 200 KB) without needing external storage.
 */
export function compressImageToDataUrl(file: File, maxDim = 1000, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Файлды оқу мүмкін болмады'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Жарамсыз сурет форматы'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas қолжетімсіз'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        if (dataUrl.length > 450_000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.6);
        }

        resolve(dataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

async function uploadViaServer(dataUrl: string): Promise<string | null> {
  try {
    const res = await fetch('/api/upload-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file: dataUrl }),
    });
    if (!res.ok) {
      return null;
    }
    const data = await res.json();
    return typeof data?.url === 'string' && data.url ? data.url : null;
  } catch {
    return null;
  }
}

async function uploadToCloudinary(file: File, cloudName: string, uploadPreset: string): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    throw new Error('Cloudinary жүктеу қатесі');
  }
  const data = await res.json();
  if (!data.secure_url) {
    throw new Error('Cloudinary сілтеме қайтармады');
  }
  return data.secure_url;
}

async function uploadToImgBB(file: File, apiKey: string): Promise<string> {
  const formData = new FormData();
  formData.append('image', file);

  const res = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    throw new Error('ImgBB жүктеу қатесі');
  }
  const data = await res.json();
  if (!data?.data?.url) {
    throw new Error('ImgBB сілтеме қайтармады');
  }
  return data.data.url;
}

/**
 * Uploads an image file using server Cloudinary -> client Cloudinary/ImgBB -> compressed Data URL fallback.
 * When `compactFallback` is true (e.g. multiple images in a single Firestore doc), uses tighter compression.
 */
export async function uploadImageFile(file: File, compactFallback = false): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Тек сурет файлдарын (JPG, PNG, WebP) таңдаңыз.');
  }

  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined;
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined;
  const imgbbKey = import.meta.env.VITE_IMGBB_API_KEY as string | undefined;

  const preparedDataUrl = await compressImageToDataUrl(file, 1400, 0.85);
  let resultUrl = await uploadViaServer(preparedDataUrl);

  if (!resultUrl && cloudName && uploadPreset) {
    resultUrl = await uploadToCloudinary(file, cloudName, uploadPreset);
  } else if (!resultUrl && imgbbKey) {
    resultUrl = await uploadToImgBB(file, imgbbKey);
  }

  if (!resultUrl) {
    resultUrl = await compressImageToDataUrl(
      file,
      compactFallback ? 800 : 1000,
      compactFallback ? 0.68 : 0.78
    );
  }

  return resultUrl;
}
