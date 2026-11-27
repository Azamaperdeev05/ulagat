import React, { useRef, useState } from 'react';
import { Upload, Image as ImageIcon, AlertCircle, X, Loader2 } from 'lucide-react';
import { normalizeImageUrl, uploadImageFile } from '../lib/imageUpload';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
  hint?: string;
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

    setIsUploading(true);
    setUploadError('');
    setPreviewError(false);

    try {
      const resultUrl = await uploadImageFile(file, false);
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
