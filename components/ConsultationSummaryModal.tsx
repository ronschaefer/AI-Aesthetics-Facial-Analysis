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

const cleanFinding = (val?: string | null, fallback = 'None observed'): string => {
  const trimmed = val?.trim();
  if (!trimmed || trimmed.toLowerCase() === 'n/a') return fallback;
  return trimmed;
};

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
  const dailyHabits = buildDailyHabitsForReport(report);

  const pig = report.pigmentationIrregularities;
  const tex = report.skinTextureSurfaceIrregularities;
  const red = report.visibleRednessVascularity;
  const ff = report.facialFindings;
  const wrk = report.wrinklesFineLines;
  const sun = report.fitzpatrickSunSafety;

  const wrinkleZones = [
    { label: 'Forehead', val: wrk?.foreheadLines?.prominence || 'N/A' },
    { label: 'Glabella', val: wrk?.glabellarLines?.prominence || 'N/A' },
    { label: "Crow's Feet", val: wrk?.crowsFeet?.prominence || 'N/A' },
    { label: 'Nasolabial', val: wrk?.nasolabialFolds?.prominence || 'N/A' },
    { label: 'Perioral', val: wrk?.perioralLines?.prominence || 'N/A' },
  ];

  const todayStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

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
          className="bg-white text-slate-900 rounded-xl shadow-2xl border border-teal-700/15 p-4 sm:p-5 print:shadow-none print:border-none print:rounded-none print:p-1 font-sans"
        >
          {/* Branded Clinic Header */}
          <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b-2 border-teal-700 pb-2 mb-2.5 print:mb-2">
            <div className="flex items-start gap-2.5">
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
                <p className="text-[10.5px] font-semibold tracking-wide text-teal-700 uppercase">
                  Physician-Led Aesthetic Consultation Summary · Honolulu, Hawaii
                </p>
                <p className="text-[10.5px] text-slate-600">
                  Dr. Kathryn Schaefer, MD — Board-Certified · Over 25 Years Clinical Experience
                </p>
              </div>
            </div>
            <div className="sm:text-right text-[10.5px] text-slate-700 space-y-0.5 tabular-nums">
              <div className="font-semibold text-slate-900">(808) 261-1121</div>
              <div>www.BotoxOahu.com</div>
              <div className="text-slate-500">Date: {todayStr}</div>
            </div>
          </header>

          {/* Top Split: Portrait + KPIs + Baseline Skin Summary (No Longevity Estimate) */}
          <section className="grid grid-cols-1 sm:grid-cols-[126px_1fr] gap-3 mb-2.5 print:mb-2 items-stretch">
            <div className="rounded-lg border border-slate-300 bg-slate-100 overflow-hidden flex items-center justify-center min-h-[130px] print:min-h-[120px]">
              {portraitSrc ? (
                <img
                  src={portraitSrc}
                  alt="Patient portrait"
                  className="w-full h-full object-cover max-h-[155px] print:max-h-[135px]"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="text-xs text-slate-400 p-3 text-center">No Portrait Loaded</span>
              )}
            </div>

            <div className="flex flex-col justify-between gap-2">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-md border border-teal-700/20 bg-teal-50/45 px-2.5 py-1.5">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                    Facial Age
                  </div>
                  <div className="text-sm sm:text-base font-bold text-slate-900 tabular-nums">
                    {report.overallSummary?.estimatedFacialAge || 'N/A'}
                  </div>
                </div>
                <div className="rounded-md border border-teal-700/20 bg-teal-50/45 px-2.5 py-1.5">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                    Aesthetics Score
                  </div>
                  <div className="text-sm sm:text-base font-bold text-teal-800 tabular-nums">
                    {Math.round(aestheticsParsed.value)}%
                  </div>
                </div>
                <div className="rounded-md border border-sky-700/20 bg-sky-50/45 px-2.5 py-1.5">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                    Youth Index
                  </div>
                  <div className="text-sm sm:text-base font-bold text-sky-800 tabular-nums">
                    {Math.round(youthParsed.value)}%
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 text-[10.5px] border-t border-slate-200 pt-1.5 leading-snug">
                <div>
                  <span className="font-semibold text-slate-600">Fitzpatrick &amp; Photoaging: </span>
                  <span className="text-slate-900">
                    {cleanFinding(sun?.estimatedFitzpatrickType, 'N/A')} ({cleanFinding(sun?.observedPhotoagingLevel, 'N/A')})
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Recommended SPF: </span>
                  <span className="text-slate-900">{cleanFinding(sun?.recommendedSPF, 'SPF 30+ daily')}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Radiance &amp; Firmness: </span>
                  <span className="text-slate-900">
                    {cleanFinding(report.ageYouthfulness?.skinLuminosityRadiance, 'N/A')} · Firmness{' '}
                    {cleanFinding(wrk?.visibleSkinLaxityScore, 'N/A')}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Face Shape: </span>
                  <span className="text-slate-900">{cleanFinding(ff?.generalFaceShape, 'N/A')}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="font-semibold text-slate-600">Facial Lesions or Rashes: </span>
                  <span className="text-slate-900">{lesionsSummary}</span>
                </div>
              </div>
            </div>
          </section>

          {/* Expanded Clinical Aesthetic Findings Grid (Pigmentation, Texture, Redness, Wrinkles) */}
          <section className="mb-2.5 print:mb-2 border-y border-slate-200 py-2">
            <h3 className="text-[10.5px] font-bold uppercase tracking-wider text-teal-900 mb-1.5">
              Detailed Aesthetic Findings
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[10px] leading-snug">
              {/* Pigmentation & Sun Damage */}
              <div className="rounded border border-slate-200/90 bg-slate-50/70 p-2 space-y-0.5">
                <div className="font-bold uppercase tracking-wide text-teal-800">
                  Pigmentation &amp; Tone ({cleanFinding(pig?.overallPigmentationUniformityScore, 'N/A')})
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Discoloration Index: </span>
                  <span className="text-slate-900">{cleanFinding(pig?.visibleDiscolorationSeverityIndex, 'N/A')}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Sunspots / Lentigines: </span>
                  <span className="text-slate-800">{cleanFinding(pig?.sunspotsLentigines)}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Melasma / PIH / Freckles: </span>
                  <span className="text-slate-800">
                    Melasma: {cleanFinding(pig?.melasmaLikePigmentation)} · PIH:{' '}
                    {cleanFinding(pig?.postInflammatoryHyperpigmentation)} · Freckles: {cleanFinding(pig?.freckles)}
                  </span>
                </div>
              </div>

              {/* Skin Texture, Pores & Hydration */}
              <div className="rounded border border-slate-200/90 bg-slate-50/70 p-2 space-y-0.5">
                <div className="font-bold uppercase tracking-wide text-teal-800">
                  Skin Texture &amp; Pores ({cleanFinding(tex?.overallSkinTextureSmoothnessScore, 'N/A')})
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Surface Roughness: </span>
                  <span className="text-slate-900">{cleanFinding(tex?.surfaceRoughnessIndex, 'N/A')}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Pore Visibility: </span>
                  <span className="text-slate-800">{cleanFinding(tex?.poreVisibility, 'N/A')}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Hydration / Oiliness / Scars: </span>
                  <span className="text-slate-800">
                    Dehydration: {cleanFinding(ff?.visibleDehydrationSigns)} · Oiliness: {cleanFinding(ff?.visualOiliness)} · Scars:{' '}
                    {cleanFinding(tex?.visibleScars?.acneScars)}
                  </span>
                </div>
              </div>

              {/* Redness, Vascularity & Under-Eye */}
              <div className="rounded border border-slate-200/90 bg-slate-50/70 p-2 space-y-0.5">
                <div className="font-bold uppercase tracking-wide text-teal-800">
                  Redness, Vascularity &amp; Under-Eye ({cleanFinding(red?.overallVisibleRednessIndex, 'N/A')})
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Erythema &amp; Capillaries: </span>
                  <span className="text-slate-800">
                    {cleanFinding(red?.generalizedErythema)} · Capillaries:{' '}
                    {cleanFinding(red?.visibleCapillariesTelangiectasias)}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Under-Eye / Dark Circles: </span>
                  <span className="text-slate-800">{cleanFinding(ff?.darkCirclesOverview)}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Key Strengths &amp; Focus: </span>
                  <span className="text-slate-800">
                    {(report.overallSummary?.keyStrengths ?? []).slice(0, 1).join('')}{' '}
                    {(report.overallSummary?.primaryAreasForVisualImprovement ?? []).length > 0
                      ? `· Focus: ${(report.overallSummary.primaryAreasForVisualImprovement ?? []).slice(0, 2).join('; ')}`
                      : ''}
                  </span>
                </div>
              </div>

              {/* Wrinkle Profile */}
              <div className="rounded border border-slate-200/90 bg-slate-50/70 p-2">
                <div className="font-bold uppercase tracking-wide text-teal-800 mb-0.5">
                  Wrinkle Profile ({cleanFinding(wrk?.overallWrinkleProminenceIndex, 'N/A')})
                </div>
                <div className="grid grid-cols-2 gap-x-2.5 gap-y-0.5">
                  {wrinkleZones.map((z) => (
                    <div key={z.label} className="flex justify-between gap-1 border-b border-slate-200/60 pb-0.5">
                      <span className="text-slate-600">{z.label}</span>
                      <span className="font-semibold text-slate-900 truncate">{z.val}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Top 3 Recommended Botox Oahu Procedures + Catalog Pricing (No generic Consultation Plan) */}
          <section className="mb-2.5 print:mb-2">
            <h3 className="text-[10.5px] font-bold uppercase tracking-wider text-teal-900 mb-1">
              Top Recommended Botox Oahu Treatments
            </h3>
            {topRecommendations.length > 0 ? (
              <div className="space-y-1.5">
                {topRecommendations.map((rec, idx) => {
                  const estimatedCost = resolveRecommendationCost(rec);
                  return (
                    <div
                      key={idx}
                      className="rounded-md border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-[10px] leading-snug"
                    >
                      <div className="font-bold text-slate-900 text-[11px] mb-0.5">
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
              <p className="text-[10.5px] text-slate-500 italic">
                Personalized treatment recommendations are still loading or unavailable.
              </p>
            )}
          </section>

          {/* Expanded Daily Habits for Healthy Skin & Aging Box */}
          <section className="mb-2 rounded-md border border-emerald-700/20 bg-emerald-50/45 px-2.5 py-2 print:py-1.5">
            <h3 className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-900 mb-1">
              Daily Habits for Healthy Skin &amp; Aging
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[10px] text-slate-700 leading-snug">
              {dailyHabits.habits.map((h) => (
                <li key={h.topic}>
                  <span className="font-semibold text-slate-900">{h.topic}</span> — {h.text}
                </li>
              ))}
            </ul>
            {dailyHabits.limitationNote && (
              <p className="mt-1 text-[9.5px] text-slate-500 italic">{dailyHabits.limitationNote}</p>
            )}
          </section>

          {/* Footer Disclaimer */}
          <footer className="border-t border-slate-200 pt-1.5 text-[9px] text-slate-500 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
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
