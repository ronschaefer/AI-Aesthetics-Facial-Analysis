import React, { useRef, useState, ChangeEvent } from 'react';

interface ImageUploaderProps {
  onImageUpload: (file: File | null) => void;
  disabled?: boolean;
  compact?: boolean;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({ onImageUpload, disabled, compact = false }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.type.startsWith('image/')) {
        setFileName(file.name);
        onImageUpload(file);
      } else {
        alert('Please upload a valid image file (e.g., JPG, PNG).');
        setFileName(null);
        onImageUpload(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    } else {
      setFileName(null);
      onImageUpload(null);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="inline-flex items-center">
      <input
        type="file"
        accept="image/*"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        disabled={disabled}
        aria-label="Image file input"
      />
      <button
        type="button"
        onClick={triggerFileInput}
        disabled={disabled}
        className={
          compact
            ? 'px-3 py-1.5 text-xs font-medium bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-100 rounded transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0'
            : 'px-6 py-3 bg-dashboard-accent-blue hover:bg-dashboard-accent-blue-dark text-white font-medium rounded-lg shadow-sm transition duration-150 ease-in-out focus:outline-none focus:ring-2 focus:ring-dashboard-accent-blue focus:ring-opacity-75 disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap shrink-0'
        }
        aria-label={fileName ? `Change image: ${fileName}` : 'Select image to upload'}
      >
        {fileName ? 'Change Photo' : 'Select Photo'}
      </button>
    </div>
  );
};

export default ImageUploader;