import React, { useRef, useState } from 'react';
import { Upload, Image as ImageIcon, AlertCircle, X, Loader2 } from 'lucide-react';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
  hint?: string;
}

/**
 * Converts common share links (e.g. Google Drive) into direct image URLs.
 */
function normalizeImageUrl(raw: string): string {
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
function compressImageToDataUrl(file: File, maxDim = 1000, quality = 0.78): Promise<string> {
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

        // Prefer WebP for smaller size; fallback to JPEG if unsupported
        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        // If still large (> 450 KB), re-compress more aggressively for Firestore 1MB limit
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

export default function ImageUploadField({
  label,
  value,
  onChange,
  placeholder = 'https://... немесе құрылғыдан жүктеңіз',
  hint,
}: ImageUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [previewError, setPreviewError] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('Тек сурет файлдарын (JPG, PNG, WebP) таңдаңыз.');
      return;
    }

    setIsUploading(true);
    setUploadError('');
    setPreviewError(false);

    try {
      const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined;
      const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined;
      const imgbbKey = import.meta.env.VITE_IMGBB_API_KEY as string | undefined;

      let resultUrl: string | null = null;

      // 1. Try server-side signed Cloudinary upload (/api/upload-image)
      const preparedDataUrl = await compressImageToDataUrl(file, 1400, 0.85);
      resultUrl = await uploadViaServer(preparedDataUrl);

      // 2. Fallback to client-side unsigned Cloudinary / ImgBB if configured
      if (!resultUrl && cloudName && uploadPreset) {
        resultUrl = await uploadToCloudinary(file, cloudName, uploadPreset);
      } else if (!resultUrl && imgbbKey) {
        resultUrl = await uploadToImgBB(file, imgbbKey);
      }

      // 3. Final fallback: compressed Data URL stored directly in Firestore
      if (!resultUrl) {
        resultUrl = await compressImageToDataUrl(file, 1000, 0.78);
      }

      onChange(resultUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Суретті жүктеу кезінде қате шықты';
      setUploadError(msg);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleUrlChange = (raw: string) => {
    setUploadError('');
    setPreviewError(false);
    onChange(normalizeImageUrl(raw));
  };

  return (
    <div>
      <label className="block text-[12px] font-medium text-gray-700 mb-1">
        {label}
      </label>

      <div className="flex gap-2">
        <input
          type="text"
          value={value.startsWith('data:image/') ? '' : value}
          onChange={(e) => handleUrlChange(e.target.value)}
          placeholder={value.startsWith('data:image/') ? 'Сурет құрылғыдан жүктелді' : placeholder}
          className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-accent/40"
        />

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-gray-900 hover:bg-gray-800 disabled:opacity-60 text-white text-[12px] font-medium transition-colors shrink-0"
        >
          {isUploading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Жүктелуде...</span>
            </>
          ) : (
            <>
              <Upload className="w-3.5 h-3.5" />
              <span>Жүктеу</span>
            </>
          )}
        </button>

        {value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setPreviewError(false);
              setUploadError('');
            }}
            title="Суретті тазалау"
            className="p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {uploadError && (
        <p className="mt-1.5 text-[11px] text-red-600 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{uploadError}</span>
        </p>
      )}

      {value && (
        <div className="mt-2.5">
          {previewError ? (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px]">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                Бұл сілтемеден сурет ашылмады (бұғатталған немесе тікелей сурет сілтемесі емес). «Жүктеу» батырмасымен құрылғыдан салыңыз.
              </span>
            </div>
          ) : (
            <div className="relative w-full h-32 rounded-xl overflow-hidden bg-gray-100 border border-gray-200 flex items-center justify-center">
              <img
                src={value}
                alt="Алдын ала қарау"
                className="w-full h-full object-contain"
                referrerPolicy="no-referrer"
                onError={() => setPreviewError(true)}
                onLoad={() => setPreviewError(false)}
              />
            </div>
          )}
        </div>
      )}

      {!value && (
        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-gray-400">
          <ImageIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{hint || 'Сурет сілтемесін қойыңыз немесе «Жүктеу» арқылы файл таңдаңыз.'}</span>
        </div>
      )}
    </div>
  );
}
