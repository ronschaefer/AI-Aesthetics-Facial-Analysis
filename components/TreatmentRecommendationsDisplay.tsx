import React from 'react';
import { AnalysisReport, TreatmentRecommendationReport, PrimaryRecommendation } from '../types';
import { buildDailyHabitsForReport, resolveRecommendationCost } from '../config/botoxOahuCatalog';

interface TreatmentRecommendationsDisplayProps {
  recommendations: TreatmentRecommendationReport;
  analysisReport?: AnalysisReport | null;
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
    <div className="mb-5 p-4 border border-slate-700/80 rounded-xl bg-slate-800/80 shadow-sm">
      <h4 className={`text-lg font-semibold ${accentColorClass} mb-2 font-orbitron`}>{item.serviceName}</h4>
      <div className="text-slate-200 space-y-2 text-sm">
        <p><strong className="font-semibold text-sky-300">Reasoning:</strong> {item.reasoning}</p>
        <p><strong className="font-semibold text-sky-300">Expected Outcome:</strong> {item.expectedOutcome}</p>
        <p><strong className="font-semibold text-amber-300">Estimated Cost:</strong> {estimatedCost}</p>
      </div>
    </div>
  );
};

const TreatmentRecommendationsDisplay: React.FC<TreatmentRecommendationsDisplayProps> = ({ recommendations, analysisReport }) => {
  if (recommendations.error) {
    return <p className="text-rose-400">Error fetching recommendations: {recommendations.error}</p>;
  }

  const { primaryRecommendations, importantConsiderations } = recommendations.treatmentRecommendationReport;
  const dailyHabits = analysisReport ? buildDailyHabitsForReport(analysisReport) : null;
  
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

  const habitsIcon = (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
    </svg>
  );

  return (
    <div className="mt-8 pt-6 border-t-2 border-slate-700/70">
      <h2 className="text-2xl sm:text-3xl font-bold text-center animated-gradient-text mb-8 py-2 flex items-center justify-center font-orbitron">
        Personalized Treatment Suggestions
      </h2>
      <p className="text-center text-slate-300 mb-8 -mt-4 text-sm">
        Based on your AI facial analysis, Botox Oahu suggests the following personalized treatments &amp; daily skin-aging habits:
      </p>

      {primaryRecommendations && primaryRecommendations.length > 0 && (
        <SectionCard title="Primary Recommendations" icon={primaryRecIcon} titleColorClass="text-dashboard-accent-green" shadowColorRGB='50, 205, 50'>
          {primaryRecommendations.map((item, index) => (
            <RecommendationItem key={index} item={item} accentColorClass="text-[#00f5d4]" />
          ))}
        </SectionCard>
      )}

      {dailyHabits && (
        <SectionCard title="Daily Habits for Healthy Skin & Aging" icon={habitsIcon} titleColorClass="text-dashboard-accent-teal" shadowColorRGB='0, 245, 212'>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-slate-200">
            {dailyHabits.habits.map((h) => (
              <div key={h.topic} className="p-3 rounded-lg border border-slate-700 bg-slate-800/75">
                <div className="font-orbitron text-xs font-bold uppercase tracking-wide text-[#00f5d4] mb-1">
                  {h.topic}
                </div>
                <p className="leading-snug">{h.text}</p>
              </div>
            ))}
          </div>
          {dailyHabits.limitationNote && (
            <p className="mt-3 text-xs text-slate-400 italic">{dailyHabits.limitationNote}</p>
          )}
        </SectionCard>
      )}
      
      {importantConsiderations && (
         <div className="mt-8 p-5 bg-slate-900/90 border border-amber-500/40 text-slate-100 rounded-xl shadow-[0_0_20px_rgba(245,158,11,0.12)]">
            <h4 className="text-lg font-semibold text-amber-300 mb-2 flex items-center font-orbitron">
                <AlertIcon /> <span className="ml-2">Important Considerations</span>
            </h4>
            <p className="text-sm text-slate-300">{importantConsiderations}</p>
         </div>
      )}
    </div>
  );
};

export default TreatmentRecommendationsDisplay;