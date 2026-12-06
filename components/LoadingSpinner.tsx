
import React from 'react';

interface LoadingSpinnerProps {
  message?: string;
}

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ message = "Analyzing image, please wait..." }) => {
  return (
    <div className="flex flex-col items-center justify-center my-8 p-4">
      <div className="w-12 h-12 border-4 border-t-dashboard-accent-teal border-r-dashboard-accent-teal border-b-dashboard-accent-teal border-l-slate-700 rounded-full animate-spin"></div>
      <p className="mt-4 text-lg text-dashboard-text-secondary">{message}</p>
    </div>
  );
};

export default LoadingSpinner;