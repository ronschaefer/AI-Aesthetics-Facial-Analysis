
import React, { useState } from 'react';

const Disclaimer: React.FC = () => {
  const [isExpanded, setIsExpanded] = useState(false);
  const disclaimerId = "full-disclaimer-content";

  if (!isExpanded) {
    return (
      <div className="text-center mt-8">
        <button
          onClick={() => setIsExpanded(true)}
          className="px-6 py-3 bg-slate-600 hover:bg-slate-700 text-dashboard-text font-medium rounded-lg shadow-md transition duration-150 ease-in-out focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-opacity-75 font-orbitron"
          aria-expanded="false"
          aria-controls={disclaimerId}
        >
          Show Important Disclaimer
        </button>
      </div>
    );
  }

  return (
    <div id={disclaimerId} className="p-6 bg-amber-800/30 border border-amber-600 text-amber-200 rounded-lg shadow-md mt-8 backdrop-blur-sm" role="region" aria-live="polite">
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-lg font-semibold text-amber-300 flex items-center font-orbitron">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          IMPORTANT DISCLAIMER
        </h3>
        <button
            onClick={() => setIsExpanded(false)}
            className="px-4 py-1 bg-amber-700 hover:bg-amber-600 text-amber-100 font-medium rounded-md text-sm shadow-sm transition duration-150 ease-in-out focus:outline-none focus:ring-2 focus:ring-amber-500 font-orbitron"
            aria-expanded="true"
            aria-controls={disclaimerId}
        >
            Hide Disclaimer
        </button>
      </div>
      <p className="text-sm">
        This analysis is based solely on visual assessment of the provided image and is for informational and aesthetic observation purposes only. It is <strong>not</strong> intended to be medical advice, a diagnosis, or a substitute for professional dermatological or medical consultation. Cosmetic procedures and treatments should always be discussed with qualified professionals.
      </p>
      <h4 className="text-md font-semibold text-amber-300 mt-4 mb-2 font-orbitron">Safety and Ethics Guidelines</h4>
      <ul className="list-disc list-inside text-sm space-y-1">
        <li><strong>Objectivity:</strong> This tool aims for a neutral and objective assessment based on visual cues.</li>
        <li><strong>No Medical Claims:</strong> This application does not make medical diagnoses, prescribe treatments, or suggest specific medical or cosmetic procedures.</li>
        <li><strong>Privacy:</strong> No personal identifying information from the image is stored or used beyond the immediate analysis. The image is processed and then discarded.</li>
        <li><strong>Image Suitability:</strong> Analysis requires a clear, full-frontal facial image. Inappropriate images (nudity, violence, etc.) or images not suitable for facial analysis will be rejected.</li>
      </ul>
    </div>
  );
};

export default Disclaimer;