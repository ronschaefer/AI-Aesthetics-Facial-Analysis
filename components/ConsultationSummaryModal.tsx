import React, { useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import type { AnalysisReport, TreatmentRecommendationReport } from '../types';
import {
  BOTOX_OAHU_PRICE_CATALOG,
  buildDailyHabitsForReport,
  resolveRecommendationCost,
} from '../config/botoxOahuCatalog';
import { getFacialLesionsDisplay, parseScoreValue } from '../utils';

interface ConsultationSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  report: AnalysisReport;
  recommendations: TreatmentRecommendationReport | null;
  portraitSrc?: string | null;
}

const ConsultationSummaryModal: React.FC<ConsultationSummaryModalProps> = ({
  isOpen,
  onClose,
  report,
  recommendations,
  portraitSrc,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isSavingJpg, setIsSavingJpg] = useState(false);

  if (!isOpen) return null;

  const aestheticsParsed = parseScoreValue(
    report.overallSummary?.AIAestheticsScore,
    0,
    100,
    'AI Aesthetics Score'
  );
  const youthParsed = parseScoreValue(
    report.ageYouthfulness?.visualYouthfulnessIndex,
    0,
    100,
    'Visual Youthfulness Index'
  );
  const lesionsSummary = getFacialLesionsDisplay(report.facialFindings);
  const topRecommendations =
    recommendations?.treatmentRecommendationReport?.primaryRecommendations?.slice(0, 3) ?? [];
  const overallStrategy = recommendations?.treatmentRecommendationReport?.overallStrategy;
  const dailyHabits = buildDailyHabitsForReport(report);

  const wrinkleZones = [
    { label: 'Forehead', val: report.wrinklesFineLines?.foreheadLines?.prominence || 'N/A' },
    { label: 'Glabella', val: report.wrinklesFineLines?.glabellarLines?.prominence || 'N/A' },
    { label: "Crow's Feet", val: report.wrinklesFineLines?.crowsFeet?.prominence || 'N/A' },
    { label: 'Nasolabial', val: report.wrinklesFineLines?.nasolabialFolds?.prominence || 'N/A' },
    { label: 'Perioral', val: report.wrinklesFineLines?.perioralLines?.prominence || 'N/A' },
  ];

  const todayStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Expose catalog count minimally via reference integrity if needed
  const _catalogReady = Boolean(BOTOX_OAHU_PRICE_CATALOG.standard_botox);

  const handlePrintPdf = () => {
    window.print();
  };

  const handleSaveCardJpg = async () => {
    if (!cardRef.current) return;
    setIsSavingJpg(true);
    try {
      const canvas = await html2canvas(cardRef.current, {
        allowTaint: true,
        useCORS: true,
        backgroundColor: '#ffffff',
        scale: Math.max(2, window.devicePixelRatio || 1),
      });
      const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = 'BotoxOahu_Consultation_Summary.jpg';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Failed to save consultation card JPG:', err);
    } finally {
      setIsSavingJpg(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/55 p-3 sm:p-5 backdrop-blur-sm print:static print:bg-white print:p-0 print:overflow-visible"
      role="dialog"
      aria-modal="true"
      aria-label="Botox Oahu Consultation Summary Card"
      data-catalog-loaded={_catalogReady ? 'true' : 'false'}
    >
      <div className="w-full max-w-4xl flex flex-col gap-3 print:max-w-none print:gap-0">
        {/* Modal Toolbar (Hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-700/20 bg-white px-4 py-2.5 text-slate-900 shadow-lg">
          <div>
            <h2 className="font-orbitron text-sm font-bold text-teal-800 uppercase tracking-wide">
              One-Page Clinic Consultation Summary
            </h2>
            <p className="text-xs text-slate-600">
              Print or save as PDF/JPG on one US Letter page for patient consultation records.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="px-3.5 py-1.5 text-xs font-orbitron uppercase tracking-wider rounded bg-teal-600 text-white font-bold hover:bg-teal-700 transition whitespace-nowrap"
            >
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={handleSaveCardJpg}
              disabled={isSavingJpg}
              className="px-3.5 py-1.5 text-xs font-orbitron uppercase tracking-wider rounded border border-amber-500/50 bg-amber-50 text-amber-800 hover:bg-amber-100 transition whitespace-nowrap disabled:opacity-50"
            >
              {isSavingJpg ? 'Saving...' : 'Save Card JPG'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-orbitron uppercase tracking-wider rounded border border-slate-300 text-slate-700 hover:bg-slate-100 transition whitespace-nowrap"
            >
              Close
            </button>
          </div>
        </div>

        {/* Printable One-Page White Paper Card (Tuned for 1 US Letter Page) */}
        <article
          id="consultation-print-card"
          ref={cardRef}
          className="bg-white text-slate-900 rounded-xl shadow-2xl border border-teal-700/15 p-5 sm:p-6 print:shadow-none print:border-none print:rounded-none print:p-1.5 font-sans"
        >
          {/* Branded Clinic Header */}
          <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b-2 border-teal-700 pb-2.5 mb-3.5 print:mb-2.5">
            <div className="flex items-start gap-2.5">
              {/* Subtle Tropical Botanical Leaf Mark */}
              <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0 mt-0.5 text-teal-700" aria-hidden="true">
                <path
                  d="M6 26 C8 14, 17 7, 27 6 C25 16, 18 24, 6 26 Z"
                  fill="rgba(13, 148, 136, 0.14)"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path d="M6 26 C13 19, 19 13, 27 6" fill="none" stroke="currentColor" strokeWidth="1.2" />
              </svg>
              <div>
                <div className="font-orbitron text-lg font-bold tracking-wider text-slate-900 leading-tight">
                  BOTOX OAHU
                </div>
                <p className="text-[11px] font-semibold tracking-wide text-teal-700 uppercase">
                  Physician-Led Aesthetic Consultation Summary · Honolulu, Hawaii
                </p>
                <p className="text-[11px] text-slate-600">
                  Dr. Kathryn Schaefer, MD — Board-Certified · Over 25 Years Clinical Experience
                </p>
              </div>
            </div>
            <div className="sm:text-right text-[11px] text-slate-700 space-y-0.5 tabular-nums">
              <div className="font-semibold text-slate-900">(808) 261-1121</div>
              <div>www.BotoxOahu.com</div>
              <div className="text-slate-500">Date: {todayStr}</div>
            </div>
          </header>

          {/* Top Split: Portrait + Key Clinical Metrics (Longevity Estimate removed per clinic printout spec) */}
          <section className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-4 mb-3.5 print:mb-2.5 items-stretch">
            <div className="rounded-lg border border-slate-300 bg-slate-100 overflow-hidden flex items-center justify-center min-h-[155px] print:min-h-[140px]">
              {portraitSrc ? (
                <img
                  src={portraitSrc}
                  alt="Patient portrait"
                  className="w-full h-full object-cover max-h-[175px] print:max-h-[155px]"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="text-xs text-slate-400 p-3 text-center">No Portrait Loaded</span>
              )}
            </div>

            <div className="flex flex-col justify-between gap-2.5">
              {/* 3-Column KPI Strip (Longevity Est. removed) */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-md border border-teal-700/20 bg-teal-50/45 p-2">
                  <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-500">
                    Facial Age
                  </div>
                  <div className="text-sm sm:text-base font-bold text-slate-900 tabular-nums mt-0.5">
                    {report.overallSummary?.estimatedFacialAge || 'N/A'}
                  </div>
                </div>
                <div className="rounded-md border border-teal-700/20 bg-teal-50/45 p-2">
                  <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-500">
                    Aesthetics Score
                  </div>
                  <div className="text-sm sm:text-base font-bold text-teal-800 tabular-nums mt-0.5">
                    {Math.round(aestheticsParsed.value)}%
                  </div>
                </div>
                <div className="rounded-md border border-sky-700/20 bg-sky-50/45 p-2">
                  <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-500">
                    Youth Index
                  </div>
                  <div className="text-sm sm:text-base font-bold text-sky-800 tabular-nums mt-0.5">
                    {Math.round(youthParsed.value)}%
                  </div>
                </div>
              </div>

              {/* Clinical Skin & Findings Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] border-t border-slate-200 pt-2">
                <div>
                  <span className="font-semibold text-slate-600">Fitzpatrick Type: </span>
                  <span className="text-slate-900">
                    {report.fitzpatrickSunSafety?.estimatedFitzpatrickType || 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Recommended SPF: </span>
                  <span className="text-slate-900">
                    {report.fitzpatrickSunSafety?.recommendedSPF || 'SPF 30+ daily'}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Face Shape: </span>
                  <span className="text-slate-900">
                    {report.facialFindings?.generalFaceShape || 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Texture &amp; Tone: </span>
                  <span className="text-slate-900">
                    {report.skinTextureSurfaceIrregularities?.overallSkinTextureSmoothnessScore || 'N/A'} ·{' '}
                    {report.pigmentationIrregularities?.overallPigmentationUniformityScore || 'N/A'}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="font-semibold text-slate-600">Facial Lesions or Rashes: </span>
                  <span className="text-slate-900">{lesionsSummary}</span>
                </div>
              </div>
            </div>
          </section>

          {/* Wrinkle Breakdown & Key Strengths */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-3 print:mb-2.5 border-y border-slate-200 py-2.5">
            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-teal-800 mb-1">
                Wrinkle Profile ({report.wrinklesFineLines?.overallWrinkleProminenceIndex || 'N/A'})
              </h3>
              <div className="space-y-0.5 text-[11px]">
                {wrinkleZones.map((z) => (
                  <div key={z.label} className="flex justify-between gap-2 border-b border-slate-100 pb-0.5">
                    <span className="text-slate-600">{z.label}</span>
                    <span className="font-semibold text-slate-900">{z.val}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-teal-800 mb-1">
                Key Aesthetic Strengths &amp; Priorities
              </h3>
              <ul className="list-disc list-inside text-[11px] text-slate-700 space-y-0.5 leading-snug">
                {(report.overallSummary?.keyStrengths ?? []).slice(0, 2).map((s, idx) => (
                  <li key={`str-${idx}`}>{s}</li>
                ))}
                {(report.overallSummary?.primaryAreasForVisualImprovement ?? []).slice(0, 2).map((a, idx) => (
                  <li key={`imp-${idx}`} className="text-slate-800">
                    <span className="font-semibold">Focus:</span> {a}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Top 3 Recommended Botox Oahu Procedures + Catalog Pricing */}
          <section className="mb-3 print:mb-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-teal-900 mb-1.5">
              Top Recommended Botox Oahu Treatments
            </h3>
            {topRecommendations.length > 0 ? (
              <div className="space-y-2 print:space-y-1.5">
                {topRecommendations.map((rec, idx) => {
                  const estimatedCost = resolveRecommendationCost(rec);
                  return (
                    <div
                      key={idx}
                      className="rounded-md border border-slate-200 bg-slate-50/80 px-2.5 py-2 print:py-1.5 text-[11px] leading-snug"
                    >
                      <div className="font-bold text-slate-900 text-xs mb-0.5">
                        {idx + 1}. {rec.serviceName}
                      </div>
                      <p className="text-slate-700 mb-0.5">
                        <span className="font-semibold text-slate-800">Clinical Rationale:</span>{' '}
                        {rec.reasoning}
                      </p>
                      <p className="text-teal-800 mb-0.5">
                        <span className="font-semibold">Expected Outcome:</span> {rec.expectedOutcome}
                      </p>
                      <p className="text-slate-900">
                        <span className="font-semibold text-amber-800">Estimated Cost</span> • {estimatedCost}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 italic">
                Personalized treatment recommendations are still loading or unavailable.
              </p>
            )}

            {overallStrategy && (
              <div className="mt-2 rounded-md border border-teal-200 bg-teal-50/70 px-2.5 py-1.5 text-[11px] text-slate-800 leading-snug">
                <span className="font-bold text-teal-900">Consultation Plan: </span>
                {overallStrategy}
              </div>
            )}
          </section>

          {/* Compact Daily Habits for Healthy Skin & Aging Box */}
          <section className="mb-2.5 rounded-md border border-emerald-700/20 bg-emerald-50/45 px-3 py-2 print:py-1.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-900 mb-1">
              Daily Habits for Healthy Skin &amp; Aging
            </h3>
            <ul className="space-y-0.5 text-[11px] text-slate-700 leading-snug">
              {dailyHabits.habits.map((h) => (
                <li key={h.topic}>
                  <span className="font-semibold text-slate-900">{h.topic}</span> — {h.text}
                </li>
              ))}
            </ul>
            {dailyHabits.limitationNote && (
              <p className="mt-1 text-[10px] text-slate-500 italic">{dailyHabits.limitationNote}</p>
            )}
          </section>

          {/* Footer Disclaimer */}
          <footer className="border-t border-slate-200 pt-2 text-[9.5px] text-slate-500 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <div>
              Informational AI visual evaluation only — final candidacy and dosing require an in-person exam with Dr. Kathryn Schaefer, MD.
            </div>
            <span className="font-semibold text-slate-700 whitespace-nowrap shrink-0">
              Botox Oahu · (808) 261-1121
            </span>
          </footer>
        </article>
      </div>
    </div>
  );
};

export default ConsultationSummaryModal;
