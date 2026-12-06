
import React from 'react';

interface ErrorMessageProps {
  message: string;
}

const ErrorMessage: React.FC<ErrorMessageProps> = ({ message }) => {
  if (!message) return null;
  return (
    <div className="my-2 p-4 bg-rose-950/80 border border-rose-500/50 text-rose-100 rounded-xl shadow-[0_0_20px_rgba(244,63,94,0.18)]" role="alert">
      <div className="flex items-center">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-3 text-rose-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <div>
          <p className="font-semibold text-rose-200">Error</p>
          <p className="text-sm text-rose-300">{message}</p>
        </div>
      </div>
    </div>
  );
};

export default ErrorMessage;