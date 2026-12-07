import React, { useRef } from 'react';

interface ImageUploaderProps {
  onImageUpload: (file: File | null) => void;
  disabled?: boolean;
  compact?: boolean;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({
  onImageUpload,
  disabled = false,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    onImageUpload(file);
    if (event.target) {
      event.target.value = '';
    }
  };

  if (compact) {
    return (
      <>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          disabled={disabled}
          className="hidden"
          aria-label="Upload facial photograph"
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="px-3 py-1.5 text-xs font-semibold bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-slate-100 rounded-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f5d4] disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-3.5 w-3.5 text-[#00f5d4]"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM6.293 6.707a1 1 0 010-1.414l3-3a1 1 0 011.414 0l3 3a1 1 0 01-1.414 1.414L11 5.414V13a1 1 0 11-2 0V5.414L7.707 6.707a1 1 0 01-1.414 0z"
              clipRule="evenodd"
            />
          </svg>
          Upload Photo
        </button>
      </>
    );
  }

  return (
    <div className="w-full">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        disabled={disabled}
        className="hidden"
        aria-label="Upload facial photograph"
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="w-full px-4 py-3 rounded-xl border-2 border-dashed border-sky-400/45 bg-slate-900/80 hover:bg-slate-800 text-slate-100 transition flex flex-col items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <span className="font-orbitron text-xs uppercase tracking-wider text-[#00f5d4]">
          Select Frontal Portrait
        </span>
        <span className="text-xs text-slate-300">
          Click to browse JPG or PNG image files
        </span>
      </button>
    </div>
  );
};

export default ImageUploader;
