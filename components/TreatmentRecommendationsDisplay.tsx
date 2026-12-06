
import React from 'react';
import { TreatmentRecommendationReport, PrimaryRecommendation } from '../types';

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

const RecommendationItem: React.FC<{ item: PrimaryRecommendation, accentColorClass?: string }> = ({ item, accentColorClass = "text-dashboard-accent-teal" }) => (
  <div className="mb-6 p-4 border border-dashboard-border rounded-lg bg-slate-700/30 shadow-sm">
    <h4 className={`text-xl font-semibold ${accentColorClass} mb-2 font-orbitron`}>{item.serviceName}</h4>
    <div className="text-dashboard-text-secondary space-y-2 text-sm">
      <p><strong className="font-medium text-dashboard-text">Reasoning:</strong> {item.reasoning}</p>
      <p><strong className="font-medium text-dashboard-text">Expected Outcome:</strong> {item.expectedOutcome}</p>
    </div>
  </div>
);

const TreatmentRecommendationsDisplay: React.FC<TreatmentRecommendationsDisplayProps> = ({ recommendations }) => {
  if (recommendations.error) {
    return <p className="text-red-400">Error fetching recommendations: {recommendations.error}</p>;
  }

  const { primaryRecommendations, overallStrategy, importantConsiderations } = recommendations.treatmentRecommendationReport;
  
  const AlertIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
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
    <div className="mt-8 pt-6 border-t-2 border-dashboard-border">
      <h2 className="text-3xl font-bold text-center animated-gradient-text mb-8 py-2 flex items-center justify-center font-orbitron">
        <span className="mr-3 text-3xl text-dashboard-accent-teal">🎯</span>
        Personalized Treatment Suggestions
      </h2>
      <p className="text-center text-dashboard-text-secondary mb-8 -mt-4 text-sm">
        Based on your AI facial analysis, our expert AI suggests the following:
      </p>

      {primaryRecommendations && primaryRecommendations.length > 0 && (
        <SectionCard title="Primary Recommendations" icon={primaryRecIcon} titleColorClass="text-dashboard-accent-green" shadowColorRGB='50, 205, 50'>
          {primaryRecommendations.map((item, index) => (
            <RecommendationItem key={index} item={item} accentColorClass="text-dashboard-accent-green" />
          ))}
        </SectionCard>
      )}

      {overallStrategy && (
        <SectionCard title="Overall Suggested Approach" icon={strategyIcon} titleColorClass="text-dashboard-accent-blue" shadowColorRGB='96, 165, 250'>
          <p className="text-dashboard-text-secondary text-lg leading-relaxed">{overallStrategy}</p>
        </SectionCard>
      )}
      
      {importantConsiderations && (
         <div className="mt-10 p-5 bg-amber-700/20 border border-amber-500 text-amber-200 rounded-lg shadow-md">
            <h4 className="text-lg font-semibold text-amber-100 mb-2 flex items-center font-orbitron">
                <AlertIcon /> <span className="ml-2">Important Considerations</span>
            </h4>
            <p className="text-sm">{importantConsiderations}</p>
         </div>
      )}
    </div>
  );
};

export default TreatmentRecommendationsDisplay;