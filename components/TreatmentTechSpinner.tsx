
import React, { useState, useEffect } from 'react';

const TreatmentTechSpinner: React.FC = () => {
  const messages = [
    "Cross-Referencing Aesthetic Matrix...",
    "Calibrating Treatment Vectors...",
    "Generating Personalized Blueprint...",
    "Optimizing Aesthetic Outcomes...",
    "Finalizing Treatment Pathways..."
  ];
  const [currentMessageIndex, setCurrentMessageIndex] = useState(0);

  useEffect(() => {
    const intervalId = setInterval(() => {
      setCurrentMessageIndex((prevIndex) => (prevIndex + 1) % messages.length);
    }, 2500); // Change message every 2.5 seconds
    return () => clearInterval(intervalId);
  }, [messages.length]);

  return (
    <div className="flex flex-col items-center justify-center my-8 p-4 text-center" aria-live="polite" aria-atomic="true">
      <div className="relative w-24 h-24 sm:w-32 sm:h-32">
        {/* Outer pulsing rings */}
        {[0, 1, 2].map(i => (
          <div
            key={`outer-ring-${i}`}
            className="absolute inset-0 rounded-full border-2 border-dashboard-accent-teal/70 animate-pulse-ring"
            style={{ animationDelay: `${i * 0.5}s` }} // Staggered pulse
          />
        ))}
        {/* Central static circle / icon placeholder */}
        <div className="absolute inset-2 sm:inset-3 rounded-full bg-dashboard-accent-teal/10 flex items-center justify-center shadow-inner">
          {/* Inner rotating element */}
          <div className="w-8 h-8 sm:w-10 sm:h-10 border-2 border-t-dashboard-accent-teal border-r-dashboard-accent-teal border-b-dashboard-accent-teal border-l-transparent rounded-full animate-spin-slow"></div>
        </div>
      </div>
      <p className="mt-6 text-lg text-dashboard-text-secondary min-h-[2.25em] transition-opacity duration-500 ease-in-out font-orbitron">
        {messages[currentMessageIndex]}
      </p>
    </div>
  );
};

export default TreatmentTechSpinner;