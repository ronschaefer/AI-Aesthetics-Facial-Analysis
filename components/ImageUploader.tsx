
import React, { useRef, useState, ChangeEvent } from 'react';

interface ImageUploaderProps {
  onImageUpload: (file: File | null) => void;
  disabled?: boolean;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({ onImageUpload, disabled }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null); // Internal state for button text

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.type.startsWith('image/')) {
        setFileName(file.name);
        onImageUpload(file);
      } else {
        alert("Please upload a valid image file (e.g., JPG, PNG).");
        setFileName(null); // Reset internal file name
        onImageUpload(null);
        if(fileInputRef.current) fileInputRef.current.value = ""; // Reset input
      }
    } else {
      setFileName(null); // Reset internal file name
      onImageUpload(null);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="flex flex-col items-center">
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
        onClick={triggerFileInput}
        disabled={disabled}
        className="px-6 py-3 bg-dashboard-accent-blue hover:bg-dashboard-accent-blue-dark text-white font-medium rounded-lg shadow-sm transition duration-150 ease-in-out focus:outline-none focus:ring-2 focus:ring-dashboard-accent-blue focus:ring-opacity-75 disabled:opacity-60 disabled:cursor-not-allowed"
        aria-label={fileName ? `Change image: ${fileName}` : "Select image to upload"}
      >
        {fileName ? `Change Image` : `Select Image`}
      </button>
    </div>
  );
};

export default ImageUploader;