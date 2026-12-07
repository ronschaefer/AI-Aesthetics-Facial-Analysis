import React from 'react';

interface ErrorMessageProps {
  message: string;
}

const ErrorMessage: React.FC<ErrorMessageProps> = ({ message }) => {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="w-full rounded-xl border border-rose-500/45 bg-[#1b0b12]/90 px-4 py-3 text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.16)] flex items-start gap-3"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-5 w-5 text-rose-400 shrink-0 mt-0.5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
        />
      </svg>
      <div className="text-xs sm:text-sm leading-snug">
        <span className="font-orbitron font-semibold uppercase tracking-wider text-rose-300 mr-1.5">
          Notice:
        </span>
        <span>{message}</span>
      </div>
    </div>
  );
};

export default ErrorMessage;
