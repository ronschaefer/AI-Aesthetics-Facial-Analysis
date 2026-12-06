


// I. Overall Summary & Key Insights
export interface OverallSummary {
  AIAestheticsScore: string; 
  estimatedFacialAge: string; // Stricter prompt: "String (e.g., '33 Years', '30-32 Years'). Provide a single number or a tight range of 2-3 years."
  keyStrengths: string[];
  primaryAreasForVisualImprovement: string[];
  uniqueStrengthsAndEnduringQualities: string[]; 
}

// II. Estimated Age & Youthfulness Indicators
export interface AgeYouthfulness {
  estimatedFacialAgeVisual: string;
  assessment: string;
  visualYouthfulnessIndex: string;
  skinLuminosityRadiance: string;
}

// III. Wrinkles & Fine Lines
export interface WrinkleAreaDetail {
  prominence: string;
  visualDescription: string;
}
export interface WrinklesFineLinesDetailed {
  overallWrinkleProminenceIndex: string;
  foreheadLines: WrinkleAreaDetail;
  glabellarLines: WrinkleAreaDetail;
  crowsFeet: WrinkleAreaDetail;
  nasolabialFolds: WrinkleAreaDetail;
  perioralLines: WrinkleAreaDetail;
  visibleSkinLaxityScore: string;
}

// IV. Pigmentation Irregularities
export interface PigmentationIrregularities {
  overallPigmentationUniformityScore: string;
  sunspotsLentigines: string; // Keep for detailed sunspots/age spots
  melasmaLikePigmentation: string;
  postInflammatoryHyperpigmentation: string;
  freckles: string; // Keep for detailed freckles
  visibleDiscolorationSeverityIndex: string;
}

// V. Skin Texture & Surface Irregularities
export interface SkinTextureSurfaceIrregularities {
  overallSkinTextureSmoothnessScore: string;
  poreVisibility: string;
  visibleScars: { // Keep for detailed scar descriptions
    acneScars: string;
    surgicalTraumaticScars: string;
  };
  surfaceRoughnessIndex: string;
}

// VI. Visible Redness & Vascularity
export interface VisibleRednessVascularity {
  overallVisibleRednessIndex: string;
  generalizedErythema: string;
  visibleCapillariesTelangiectasias: string;
  inflammationIndicatorsVisible: string;
}

// VII. Fitzpatrick Skin Type & Sun Safety Assessment
export interface FitzpatrickSunSafety {
  estimatedFitzpatrickType: string;
  skinColorObservations: string;
  observedPhotoagingLevel: string; 
  sunProtectionAdvice: string;
  recommendedSPF: string;
  estimatedTimeToBurnHawaiiNoon: string; 
  // melanomaRiskScore was removed
  sunburnLikelihoodScore: string; // e.g., "4/5 (High Likelihood)", "90% (Very High Likelihood)"
}

// VIII. Facial Findings (Consolidated and Expanded)
export interface FacialFindings {
  eyeColor: string;
  eyeColorPopulationPercentage: string;
  hairColor: string;
  hairColorPopulationPercentage?: string; 
  generalFaceShape: string;
  facialHair: string;
  hairlineRecessionBaldness: string;
  visibleScarsOverview: string;
  visibleMolesOverview: string;
  visibleBruises: string;
  darkCirclesOverview: string;
  acnePresenceAndType: string;
  acneSeverityCount: string;
  facialLesionsOrRashes: string;
  rosaceaLikePatterns?: string;
  visibleDehydrationSigns: string; 
  visualOiliness: string; 
  imageRealismAssessment?: string; // New field for image realism/retouching assessment
}

// IX. Additional Visual Observations (Now "Speculative Deductions")
export interface AdditionalObservations {
  estimatedLifeExpectancy?: string; // Format: "Est. Lifespan Remaining: X-Y Years"
  estimatedLifeExpectancyCertaintyScore?: string; // New: Certainty for lifespan estimation
  genderPresentationVisualScale?: string; 
  genderPresentationVisualScaleCertaintyScore?: string; 
  // Demographics
  raceEthnicity?: string; 
  raceEthnicityCertaintyScore?: string;
  geographicOrigin?: string; 
  geographicOriginCertaintyScore?: string;

  // Health & Lifestyle Indicators
  generalHealth?: string; 
  generalHealthCertaintyScore?: string;
  smokingVaping?: string; 
  smokingVapingCertaintyScore?: string;
  sunExposureEvidence?: string; 
  sunExposureEvidenceCertaintyScore?: string;
  sleepQualityIndicators?: string; 
  sleepQualityIndicatorsCertaintyScore?: string;
  dentalHealthVisual?: string; 
  dentalHealthVisualCertaintyScore?: string;

  // Specific Conditions
  specificConditionSigns?: string; 
  specificConditionSignsCertaintyScore?: string;

  // Behavioral & Personality Traits
  restingExpression?: string; 
  restingExpressionCertaintyScore?: string;
  groomingHabits?: string; 
  groomingHabitsCertaintyScore?: string;
  predominantEmotionsVisualCues?: string; 
  predominantEmotionsVisualCuesCertaintyScore?: string;

  // Socioeconomic & Background
  wealthStatusVisualCues?: string; 
  wealthStatusVisualCuesCertaintyScore?: string;
  occupationLifestyleVisualCues?: string; 
  occupationLifestyleVisualCuesCertaintyScore?: string;

  // Body Habitus / Weight Estimation
  estimatedWeightVisual?: string;
  estimatedWeightVisualCertaintyScore?: string;
}


// Main AnalysisReport
export interface AnalysisReport {
  overallSummary: OverallSummary;
  ageYouthfulness: AgeYouthfulness;
  wrinklesFineLines: WrinklesFineLinesDetailed;
  pigmentationIrregularities: PigmentationIrregularities;
  skinTextureSurfaceIrregularities: SkinTextureSurfaceIrregularities;
  visibleRednessVascularity: VisibleRednessVascularity;
  fitzpatrickSunSafety: FitzpatrickSunSafety; 
  facialFindings: FacialFindings;
  additionalObservations?: AdditionalObservations; 
}

// GeminiApiResponse needs to reflect this new structure.
export interface GeminiApiResponse extends Partial<AnalysisReport> {
  error?: string;
}

// X. Treatment Recommendations
export interface PrimaryRecommendation {
  serviceName: string;
  serviceId?: string;
  treatmentArea?: string;
  reasoning: string;
  expectedOutcome: string;
}

export interface TreatmentRecommendationDetails {
  primaryRecommendations: PrimaryRecommendation[];
  overallStrategy: string;
  importantConsiderations: string;
}

export interface TreatmentRecommendationReport {
  treatmentRecommendationReport: TreatmentRecommendationDetails;
  error?: string; // For errors specific to fetching recommendations
}

export interface LongevityEstimationResult {
  estimatedAgeAtDeath: number;
  errorMarginYears: number;
  estimatedLifespanRemainingRange: string;
  estimatedLifeExpectancy: string;
  certaintyScore: string;
  error?: string;
}