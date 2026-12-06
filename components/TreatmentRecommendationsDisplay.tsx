import React from 'react';
import { TreatmentRecommendationReport, PrimaryRecommendation } from '../types';
import { resolveRecommendationCost } from '../config/botoxOahuCatalog';

interface TreatmentRecommendationsDisplayProps {
  recommendations: TreatmentRecommendationReport;
}

const SectionCard: React.FC<{ title: string; children: React.ReactNode; icon?: React.ReactNode | string; className?: string; titleColorClass?: string; shadowColorRGB?: string }> = 
    ({ title, children, icon, className, titleColorClass = "text-dashboard-accent-teal", shadowColorRGB = "0, 245, 212" }) => (
  <div 
    className={`dashboard-panel mb-8 p-5 ${className}`}
    style={{ '--title-color': `var(--${titleColorClass.replace('text-','').replace('-dark','')})`, '--shadow-color': shadowColorRGB } as React.CSSProperties}
  >
    <h3 className={`dashboard-panel-title text-xl mb-4 flex items-center ${titleColorClass}`}>
      {typeof icon === 'string' ? <span className="mr-3 text-2xl">{icon}</span> : icon && <span className={`mr-3 ${titleColorClass}`}>{icon}</span>}
      {title}
    </h3>
    {children}
  </div>
);

const RecommendationItem: React.FC<{ item: PrimaryRecommendation, accentColorClass?: string }> = ({ item, accentColorClass = "text-[#00f5d4]" }) => {
  const estimatedCost = resolveRecommendationCost(item);
  return (
    <div className="mb-5 p-4 border border-emerald-500/25 rounded-xl bg-[#07241d]/85 shadow-sm">
      <h4 className={`text-lg font-semibold ${accentColorClass} mb-2 font-orbitron`}>{item.serviceName}</h4>
      <div className="text-emerald-100/85 space-y-2 text-sm">
        <p><strong className="font-semibold text-emerald-200">Reasoning:</strong> {item.reasoning}</p>
        <p><strong className="font-semibold text-emerald-200">Expected Outcome:</strong> {item.expectedOutcome}</p>
        <p><strong className="font-semibold text-amber-300">Estimated Cost:</strong> {estimatedCost}</p>
      </div>
    </div>
  );
};

const TreatmentRecommendationsDisplay: React.FC<TreatmentRecommendationsDisplayProps> = ({ recommendations }) => {
  if (recommendations.error) {
    return <p className="text-rose-400">Error fetching recommendations: {recommendations.error}</p>;
  }

  const { primaryRecommendations, overallStrategy, importantConsiderations } = recommendations.treatmentRecommendationReport;
  
  const AlertIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
  );

  const primaryRecIcon = (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
  const strategyIcon = (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  );

  return (
    <div className="mt-8 pt-6 border-t-2 border-emerald-500/20">
      <h2 className="text-2xl sm:text-3xl font-bold text-center animated-gradient-text mb-8 py-2 flex items-center justify-center font-orbitron">
        Personalized Treatment Suggestions
      </h2>
      <p className="text-center text-emerald-200/75 mb-8 -mt-4 text-sm">
        Based on your AI facial analysis, Botox Oahu suggests the following personalized plan:
      </p>

      {primaryRecommendations && primaryRecommendations.length > 0 && (
        <SectionCard title="Primary Recommendations" icon={primaryRecIcon} titleColorClass="text-dashboard-accent-green" shadowColorRGB='50, 205, 50'>
          {primaryRecommendations.map((item, index) => (
            <RecommendationItem key={index} item={item} accentColorClass="text-[#00f5d4]" />
          ))}
        </SectionCard>
      )}

      {overallStrategy && (
        <SectionCard title="Overall Suggested Approach" icon={strategyIcon} titleColorClass="text-dashboard-accent-blue" shadowColorRGB='52, 211, 153'>
          <p className="text-emerald-50 text-base sm:text-lg leading-relaxed">{overallStrategy}</p>
        </SectionCard>
      )}
      
      {importantConsiderations && (
         <div className="mt-8 p-5 bg-[#061e18]/92 border border-amber-500/40 text-emerald-50 rounded-xl shadow-[0_0_20px_rgba(245,158,11,0.12)]">
            <h4 className="text-lg font-semibold text-amber-300 mb-2 flex items-center font-orbitron">
                <AlertIcon /> <span className="ml-2">Important Considerations</span>
            </h4>
            <p className="text-sm text-emerald-100/85">{importantConsiderations}</p>
         </div>
      )}
    </div>
  );
};

export default TreatmentRecommendationsDisplay;