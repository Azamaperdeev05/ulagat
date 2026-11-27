import React, { useRef, useState } from 'react';
import { Upload, Image as ImageIcon, AlertCircle, X, Loader2, Plus, Star } from 'lucide-react';
import { normalizeImageUrl, uploadImageFile } from '../lib/imageUpload';

interface MultiImageUploadFieldProps {
  label: string;
  images: string[];
  onChange: (images: string[]) => void;
  placeholder?: string;
  hint?: string;
}

export default function MultiImageUploadField({
  label,
  images,
  onChange,
  placeholder = 'https://... сілтемесін қойып «Қосу» басыңыз',
  hint,
}: MultiImageUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [urlInput, setUrlInput] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [brokenIndices, setBrokenIndices] = useState<Record<number, boolean>>({});

  const handleFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsUploading(true);
    setUploadError('');

    try {
      const uploaded: string[] = [];
      for (const file of files) {
        const url = await uploadImageFile(file, true);
        uploaded.push(url);
      }
      onChange([...images, ...uploaded]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Суреттерді жүктеу кезінде қате шықты';
      setUploadError(msg);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAddUrl = () => {
    const normalized = normalizeImageUrl(urlInput);
    if (!normalized) return;
    setUploadError('');
    onChange([...images, normalized]);
    setUrlInput('');
  };

  const handleRemove = (index: number) => {
    const next = images.filter((_, i) => i !== index);
    onChange(next);
    setBrokenIndices({});
  };

  const handleSetMain = (index: number) => {
    if (index === 0) return;
    const selected = images[index];
    const rest = images.filter((_, i) => i !== index);
    onChange([selected, ...rest]);
    setBrokenIndices({});
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="block text-[12px] font-medium text-gray-700">
          {label} {images.length > 0 && <span className="text-accent">({images.length})</span>}
        </label>
        {images.length > 1 && (
          <span className="text-[11px] text-gray-400">1-ші сурет негізгі мұқаба болады</span>
        )}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAddUrl();
            }
          }}
          placeholder={placeholder}
          className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-accent/40"
        />

        {urlInput.trim() && (
          <button
            type="button"
            onClick={handleAddUrl}
            className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-[12px] font-medium transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Қосу</span>
          </button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFilesChange}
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
      </div>

      {uploadError && (
        <p className="mt-1.5 text-[11px] text-red-600 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{uploadError}</span>
        </p>
      )}

      {images.length > 0 ? (
        <div className="mt-3 grid grid-cols-3 sm:grid-cols-4 gap-2.5">
          {images.map((src, idx) => (
            <div
              key={`${idx}-${src.slice(0, 32)}`}
              className={`relative group aspect-square rounded-xl overflow-hidden bg-gray-100 border ${
                idx === 0 ? 'border-accent ring-2 ring-accent/20' : 'border-gray-200'
              }`}
            >
              {brokenIndices[idx] ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center bg-amber-50 text-amber-700 text-[10px]">
                  <AlertCircle className="w-4 h-4 mb-1 shrink-0" />
                  <span>Ашылмады</span>
                </div>
              ) : (
                <img
                  src={src}
                  alt={`Фото ${idx + 1}`}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={() => setBrokenIndices((prev) => ({ ...prev, [idx]: true }))}
                />
              )}

              {idx === 0 && (
                <span className="absolute top-1.5 left-1.5 bg-accent text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-md shadow-xs">
                  Негізгі
                </span>
              )}

              <div className="absolute top-1.5 right-1.5 flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                {idx > 0 && (
                  <button
                    type="button"
                    onClick={() => handleSetMain(idx)}
                    title="Негізгі сурет ету"
                    className="p-1 rounded-md bg-white/90 hover:bg-white text-gray-700 shadow-xs"
                  >
                    <Star className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  title="Өшіру"
                  className="p-1 rounded-md bg-red-600/90 hover:bg-red-600 text-white shadow-xs"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-gray-400">
          <ImageIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{hint || 'Бірнеше фотоны бірден таңдап жүктей аласыз.'}</span>
        </div>
      )}
    </div>
  );
}
