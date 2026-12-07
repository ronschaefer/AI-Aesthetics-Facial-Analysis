import type {
  AnalysisReport,
  GeminiApiResponse,
  LongevityEstimationResult,
  TreatmentRecommendationReport,
} from '../types.ts';

export const getAnalysisPrompt = (): string => {
  return `
Analyze the provided facial image based on visual aesthetic markers.
Return your analysis STRICTLY in the following JSON format. Do NOT include any explanatory text before or after the JSON object. Do NOT use markdown like \`\`\`json.
For string fields, if a feature is not observed or not applicable, state "None observed", "N/A", or similar neutral phrasing unless otherwise specified. For string arrays, if none, provide an empty array or an array with one string like "None observed."
Refer to the Fitzpatrick skin type scale (I-VI) for estimations.

**For 'ageYouthfulness.estimatedFacialAgeVisual': Ensure this visual age estimation is consistent with and ideally closely matches the 'overallSummary.estimatedFacialAge'. For example, if overallSummary.estimatedFacialAge is '35 Years', ageYouthfulness.estimatedFacialAgeVisual should also be around '35 Years' or 'Mid 30s', not significantly lower like 'Late 20s' unless there's an extreme discrepancy you intend to highlight in the 'assessment' field.**

**For the 'uniqueStrengthsAndEnduringQualities' field specifically, use positive, encouraging, and benefit-driven language. Frame observations to highlight the client's natural advantages or positive potentials, focusing on outcomes like 'smoother skin,' 'radiant glow,' 'youthful contours,' or 'enhanced confidence.' Use positive reframing where appropriate (e.g., describe an absence of issues as a 'great starting point' or 'ideal canvas').**

**For the 'additionalObservations' section (which will be titled 'Speculative Deductions' in the UI): These are speculative visual inferences. For EACH field (including 'estimatedLifeExpectancy') and its corresponding '[fieldName]CertaintyScore' (e.g., 'raceEthnicityCertaintyScore': '70/100'), provide a brief observation and a certainty score (0-100, e.g., 'X/100' or 'X%') ONLY IF strong visual cues are present. If there's insufficient visual information or high uncertainty for a field, OMIT THE FIELD and its certainty score, or state 'Not enough visual information' for the field and a low certainty (e.g., '10/100'). Frame general observations cautiously (e.g., 'Appears to suggest...', 'May indicate...', 'Possible signs of...') and emphasize these are visual inferences, not diagnoses—EXCEPT for 'groomingHabits' and 'wealthStatusVisualCues', where you MUST make a decisive visual judgment call beginning with one of the exact specified rating tiers whenever sufficient visual cues exist.**

**For 'facialFindings.imageRealismAssessment': If the image is clearly a cartoon, illustration, or so heavily filtered/retouched that it does not represent a real human face suitable for detailed aesthetic analysis, state this clearly (e.g., 'Image appears to be a cartoon/illustration/heavily filtered, not suitable for detailed facial analysis.') and make other findings minimal or state 'N/A due to image type'. Otherwise, assess for subtle retouching: e.g., 'Appears to be a natural photograph.', 'May have signs of digital retouching (e.g., unnaturally smooth skin, altered features).', 'Minor sharpening or color correction suspected.' If no specific cues, state 'Appears to be a natural photograph.' or 'Not enough visual information for detailed realism assessment.'**


JSON Format:
{
  "overallSummary": {
    "estimatedFacialAge": "String (e.g., '33 Years', '30-32 Years', 'Around 40 Years'). Provide a single number or a tight numeric range (e.g., 2-3 years span). This age is used for subsequent calculations like lifespan estimation.",
    "AIAestheticsScore": "String (e.g., '88/100', '75% Visual Appeal'). This score should be a holistic visual aesthetic assessment from 0-100 (100 being visually flawless or ideal), derived from considering all the detailed subsequent sections. Provide the score as X/100 or a percentage like X%.",
    "keyStrengths": ["String (e.g., 'Good facial symmetry')", "String (e.g., 'Smooth skin texture in most areas')"],
    "primaryAreasForVisualImprovement": ["String (e.g., 'Addressing forehead lines')", "String (e.g., 'Improving skin tone evenness on cheeks')"],
    "uniqueStrengthsAndEnduringQualities": [
        "String (e.g., 'Remarkably Clear Complexion: You possess a fantastic foundation with a notable lack of active breakouts, suggesting resilient skin health and making it an ideal canvas for rejuvenation.')",
        "String (e.g., 'Smooth, Unblemished Canvas: No prominent scarring is observed, which means we can focus purely on enhancing skin texture and tone without the need to address past damage.')",
        "String (e.g., 'Underlying Skin Health: The absence of significant PIH or extensive freckling suggests a good baseline for pigment correction treatments, allowing for a clearer, more uniform complexion.')",
        "String (e.g., 'Good facial symmetry, contributing to overall facial harmony and balance.')",
        "String (e.g., 'Naturally plump lip contour, which is often associated with youth and vitality.')",
        "String (e.g., 'Healthy skin hydration in key areas, indicative of a well-functioning skin barrier and contributing to a radiant appearance.')",
        "String (e.g., 'Well-Defined Cheekbones: Your natural bone structure provides excellent facial contour and definition, enhancing your features.')",
        "String (e.g., 'Bright, Expressive Eyes: Your eyes are a captivating feature, appearing alert and vibrant, drawing positive attention.')"
    ]
  },
  "ageYouthfulness": {
    "estimatedFacialAgeVisual": "String (e.g., '33 Years', 'Mid 30s'). THIS SHOULD BE CONSISTENT with overallSummary.estimatedFacialAge.",
    "assessment": "String (e.g., 'Facial appearance suggests a visual age slightly younger than typical for mid-30s.')",
    "visualYouthfulnessIndex": "String (e.g., '85%', '70/100')",
    "skinLuminosityRadiance": "String (e.g., 'Good (4/5)', 'Appears somewhat dull')"
  },
  "wrinklesFineLines": {
    "overallWrinkleProminenceIndex": "String (e.g., 'Mild-Moderate (2.7/5)', 'Low')",
    "foreheadLines": {
      "prominence": "String (e.g., 'Moderate (3/5)', 'Faint')",
      "visualDescription": "String (e.g., 'Several horizontal lines visible across the forehead, average perceived depth 0.8mm.')"
    },
    "glabellarLines": {
      "prominence": "String (e.g., 'Mild (2/5)')",
      "visualDescription": "String (e.g., 'Faint vertical lines between eyebrows.')"
    },
    "crowsFeet": {
      "prominence": "String (e.g., 'Mild-Moderate (2.5/5)')",
      "visualDescription": "String (e.g., 'Fine lines radiating from outer eye corners, visible at rest.')"
    },
    "nasolabialFolds": {
      "prominence": "String (e.g., 'Mild (1.8/5)')",
      "visualDescription": "String (e.g., 'Shallow indentations from nose to mouth corners.')"
    },
    "perioralLines": {
      "prominence": "String (e.g., 'Absent to Very Faint (0.5/5)')",
      "visualDescription": "String (e.g., 'No significant lines detected around the mouth area.')"
    },
    "visibleSkinLaxityScore": "String (e.g., 'Good (85%)', 'Shows some signs of reduced firmness')"
  },
  "pigmentationIrregularities": {
    "overallPigmentationUniformityScore": "String (e.g., '72/100 (Good)', 'Uneven')",
    "sunspotsLentigines": "String describing density, count, size, color, and location (e.g., 'Low-Moderate Density. Count: Approx 5-7 light to medium brown spots (3-5mm diameter) on upper cheeks and temples.', 'None observed')",
    "melasmaLikePigmentation": "String describing appearance and location (e.g., 'Faint symmetrical patches on both cheeks consistent with early melasma patterns.', 'None observed')",
    "postInflammatoryHyperpigmentation": "String describing appearance and location (e.g., 'Minimal: 1-2 small, faint reddish-brown marks on lower cheek.', 'None observed')",
    "freckles": "String describing density and location (e.g., 'Light density across nose and upper cheeks.', 'None observed')",
    "visibleDiscolorationSeverityIndex": "String (e.g., 'Mild-Moderate (2.0/5)', 'Low')"
  },
  "skinTextureSurfaceIrregularities": {
    "overallSkinTextureSmoothnessScore": "String (e.g., '85/100 (Excellent)', 'Somewhat rough')",
    "poreVisibility": "String describing size, refinement, and location (e.g., 'Minimal-Controlled: Pores generally small, slightly more visible on nose and central forehead.', 'Enlarged pores on T-zone')",
    "visibleScars": {
      "acneScars": "String description (e.g., '1-2 minor, shallow, broad depressions (boxcar type) on left cheek. Appear well-healed.', 'None observed')",
      "surgicalTraumaticScars": "String description (e.g., 'Faint linear scar above left eyebrow.', 'Not detected on frontal view.')"
    },
    "surfaceRoughnessIndex": "String (e.g., 'Very Smooth (90%)', 'Evidence of some flakiness')"
  },
  "visibleRednessVascularity": {
    "overallVisibleRednessIndex": "String (e.g., 'Moderate (3.0/5)', 'Low')",
    "generalizedErythema": "String describing presence and location (e.g., 'Present across central cheeks and nose, giving a flushed appearance.', 'None observed')",
    "visibleCapillariesTelangiectasias": "String describing appearance and location (e.g., 'A few fine red lines around nostrils and faintly on central cheeks.', 'None observed')",
    "inflammationIndicatorsVisible": "String (e.g., 'Visual patterns suggest mild irritation or sensitivity.', 'No clear signs of inflammation')"
  },
  "fitzpatrickSunSafety": {
    "estimatedFitzpatrickType": "String (e.g., 'Type II: Burns easily, tans minimally', 'Type IV: Burns minimally, tans easily to moderate brown')",
    "skinColorObservations": "String (e.g., 'Fair skin tone, likely sensitive to sun exposure.', 'Light brown skin, shows some natural melanin protection.')",
    "observedPhotoagingLevel": "String (e.g., 'None (0/4)', 'Mild (1/4)', 'Moderate (2/4)', 'Significant (3/4)', 'Severe (4/4)' - provide a score like X/4 and a textual description based on visible signs of sun damage)",
    "sunProtectionAdvice": "String (e.g., 'Diligent sun protection including high SPF broad-spectrum sunscreen, seeking shade, and protective clothing (hat, sunglasses) is essential.', 'Consistent sun protection is advised to prevent premature aging and hyperpigmentation.')",
    "recommendedSPF": "String (e.g., 'SPF 50+ daily, reapplied every 2 hours during peak sun.', 'SPF 30+ daily')",
    "estimatedTimeToBurnHawaiiNoon": "String (e.g., 'Rough estimate: 5-10 minutes to initial reddening without protection. This is a general guideline; actual time can vary significantly based on UV index, individual sensitivity, and prior exposure. Consistent protection is crucial.', 'Rough estimate: 20-30 minutes to initial reddening without protection. This is a general guideline; individual factors apply. Prolonged exposure is not advised.')",
    "sunburnLikelihoodScore": "String (e.g., '4/5 (High Likelihood)', '75% (High Likelihood)'). Estimate the likelihood of developing a sunburn after approximately 30 minutes of midday sun exposure on a typical sunny day, without sun protection. Provide a score (X/5 or X%) based on the estimated Fitzpatrick type. Consider Type I/II as high risk, Type III as moderate, Type IV as low-moderate, and Type V/VI as very low risk *under these specific conditions (30 min exposure)*."
  },
  "facialFindings": {
    "eyeColor": "String (e.g., 'Brown', 'Blue', 'Hazel', 'Green', 'Gray'). Always provide this observation.",
    "eyeColorPopulationPercentage": "String (e.g., 'Brown eyes are found in ~70-79% of the world\\'s population.'). Always provide this observation.",
    "hairColor": "String (e.g., 'Dark Brown', 'Blonde', 'Black', 'Red', 'Gray'). Always provide this observation.",
    "hairColorPopulationPercentage": "String (e.g., 'Dark Brown hair is found in ~40% of the world\\'s population.'). Provide this if known.",
    "generalFaceShape": "String (e.g., 'Oval', 'Round', 'Square', 'Heart', 'Diamond', 'Long'). Always provide this observation.",
    "facialHair": "String. If none or unremarkable, state 'None observed'. Otherwise, describe (e.g., 'Light stubble on chin and cheeks.').",
    "hairlineRecessionBaldness": "String. If none or unremarkable, state 'None observed' or 'Full hairline'. Otherwise, describe (e.g., 'Mild temporal recession.').",
    "visibleScarsOverview": "String. If none or unremarkable, state 'None observed'. Otherwise, describe (e.g., 'Faint linear scar above left eyebrow noted.').",
    "visibleMolesOverview": "String. If none or unremarkable, state 'None observed'. Otherwise, describe (e.g., 'Several small, benign-appearing moles on cheeks.').",
    "visibleBruises": "String. If none or unremarkable, state 'None observed'. Otherwise, describe (e.g., 'Slight yellowish discoloration under right eye, suggestive of a resolving bruise.').",
    "darkCirclesOverview": "String. If none or unremarkable, state 'None observed' or 'Minimal shadowing'. Otherwise, explicitly describe any dark circles, under-eye bags, under-eye puffiness, under-eye hollows, or crepey/thin under-eye skin (e.g., 'Moderate bluish-purple dark circles with early under-eye bags, mild puffiness, and subtle hollowing.').",
    "acnePresenceAndType": "String. If none or unremarkable, state 'None observed'. Otherwise, describe (e.g., 'Active breakouts present: Mix of papules and pustules on forehead and chin.').",
    "acneSeverityCount": "String. If none or unremarkable, state 'None observed'. Otherwise, describe (e.g., 'Mild: Approximately 3-4 small papules noted on forehead.').",
    "facialLesionsOrRashes": "String. Describe ALL visible facial skin lesions, rashes, or surface marks observed (e.g., acne papules/pustules/comedones, scars, moles/nevi, rosacea-like flushing/telangiectasias, dermatitis/eczema patches, bruises, milia, or keratoses) with approximate location. If no lesions or rashes are observed, state strictly 'None'. This is an AI visual observation, not a diagnosis.",
    "visibleDehydrationSigns": "String. If none or unremarkable, state 'None observed'. Otherwise, describe (e.g., 'Fine lines on cheeks may indicate superficial dehydration').",
    "visualOiliness": "String. If none or unremarkable, state 'None observed'. Otherwise, describe (e.g., 'Appears excessively oily on forehead and nose')",
    "imageRealismAssessment": "String. Assessment of image realism. E.g., 'Appears to be a natural photograph.', 'May have signs of digital retouching (e.g., unnaturally smooth skin, altered features).', 'Image appears to be a cartoon/illustration/heavily filtered, not suitable for detailed facial analysis.' If no specific cues, state 'Appears to be a natural photograph.' or 'Not enough visual information for detailed realism assessment.' If an image is clearly a cartoon, illustration, or so heavily filtered that it does not represent a real human face for aesthetic analysis, state 'Image appears to be a cartoon/illustration/heavily filtered, not suitable for detailed facial analysis.' and provide minimal other findings."
  },
  "additionalObservations": {
    "estimatedLifeExpectancy": "String. First, state the conditional remaining life expectancy. If available, use actuarial data for **Hawaii**. If 'genderPresentationVisualScaleCertaintyScore' indicates >75% certainty for gender AND/OR 'raceEthnicityCertaintyScore' indicates >50% certainty for race/ethnicity, incorporate these into the actuarial search (e.g., 'An average [Race] [Gender] living in Hawaii of [estimatedFacialAge from overallSummary] has a conditional remaining life expectancy of ~XX years.' or 'An average [Gender] living in Hawaii of [estimatedFacialAge from overallSummary] has a conditional remaining life expectancy of ~XX years.' or 'An average person living in Hawaii of [estimatedFacialAge from overallSummary] has a conditional remaining life expectancy of ~XX years.'). If specific Hawaiian data for that demographic is unavailable, use general developed country averages, noting this. Then, based on PURELY VISUAL cues (apparent health, vitality, weight/habitus, smoking/sun signs), provide an adjusted 'Est. Lifespan Remaining: [MIN_YEARS]-[MAX_YEARS] Years' AND calculate 'Est. Age at Death: [AVG_DEATH_AGE] +/- [MARGIN] years' where [MARGIN] reflects real epistemic uncertainty (e.g. 2-4 years when visual/health cues are very clear, 6-10+ years when uncertain/obscured; do NOT default blindly to 5). Example: 'An average White male living in Hawaii of 35 has a conditional remaining life expectancy of ~46 years. Based on visual cues, Est. Lifespan Remaining: 45-53 Years (Est. Age at Death: 84 +/- 4 years).' Omit this field entirely if 'estimatedFacialAge' from overallSummary is not determined.",
    "estimatedLifeExpectancyCertaintyScore": "String (e.g., '60/100'). Certainty for the *visually adjusted* estimatedLifeExpectancy.",
    "genderPresentationVisualScale": "String (e.g., 'Visually appears predominantly Masculine', 'Balanced/Androgynous Features', 'Visually appears predominantly Feminine'). This is a textual scale based on visual cues.",
    "genderPresentationVisualScaleCertaintyScore": "String (e.g., '80/100'). Certainty for the genderPresentationVisualScale.",
    "raceEthnicity": "String (e.g., 'Features may suggest [Ancestral Group] heritage.') or omit/ 'Not enough visual information.'",
    "raceEthnicityCertaintyScore": "String (e.g., '60/100'). Certainty for race/ethnicity.",
    "geographicOrigin": "String (e.g., 'Facial structure shares some characteristics with populations from [Region/Country].') or omit/ 'Not enough visual information.'",
    "geographicOriginCertaintyScore": "String (e.g., '50/100'). Certainty for geographic origin.",
    "generalHealth": "String (e.g., 'Skin tone appears vibrant and healthy.') or omit/ 'Not enough visual information.'",
    "generalHealthCertaintyScore": "String (e.g., '70/100'). Certainty for general health.",
    "smokingVaping": "String (e.g., 'Possible subtle lines around the mouth sometimes associated with smoking.') or omit/ 'Not enough visual information.'",
    "smokingVapingCertaintyScore": "String (e.g., '40/100'). Certainty for smoking/vaping signs.",
    "sunExposureEvidence": "String (e.g., 'Evidence of moderate chronic sun exposure on the décolletage (if visible).') or omit/ 'Not enough visual information.'",
    "sunExposureEvidenceCertaintyScore": "String (e.g., '75/100'). Certainty for sun exposure evidence.",
    "sleepQualityIndicators": "String (e.g., 'Dark circles and slight puffiness under eyes may suggest inconsistent sleep quality.') or omit/ 'Not enough visual information.'",
    "sleepQualityIndicatorsCertaintyScore": "String (e.g., '65/100'). Certainty for sleep quality indicators.",
    "dentalHealthVisual": "String (e.g., 'Visible teeth (if any) appear generally aligned and of good color.') or omit/ 'Not enough visual information/Teeth not clearly visible.'",
    "dentalHealthVisualCertaintyScore": "String (e.g., '50/100'). Certainty if teeth are visible.",
    "specificConditionSigns": "String (e.g., 'No visual cues suggest specific underlying genetic conditions.') or omit/ 'Not enough visual information.'",
    "specificConditionSignsCertaintyScore": "String (e.g., '30/100'). Certainty for specific condition signs.",
    "restingExpression": "String (e.g., 'Resting facial expression appears neutral to slightly serious.') or omit/ 'Not enough visual information.'",
    "restingExpressionCertaintyScore": "String (e.g., '60/100'). Certainty for resting expression.",
    "groomingHabits": "String. Make a decisive visual judgment call starting with ONE exact rating tier: 'Poor grooming habits', 'Average grooming habits', 'Good grooming habits', or 'Excellent grooming habits', followed by a concise explanation citing observed cues (hair styling/neatness, facial hair trim, eyebrow shaping, skincare/hygiene cues). Example: 'Good grooming habits — eyebrows are neatly shaped, hair is styled, and skin appears clean and cared for.' Only state 'Not enough visual information.' if grooming cues are completely obscured.",
    "groomingHabitsCertaintyScore": "String (e.g., '75/100'). Certainty for grooming habits (provide >30/100 whenever facial grooming cues are visible).",
    "predominantEmotionsVisualCues": "String (e.g., 'Expression lines around eyes suggest frequent smiling.') or omit/ 'Not enough visual information.'",
    "predominantEmotionsVisualCuesCertaintyScore": "String (e.g., '55/100'). Certainty for predominant emotions.",
    "wealthStatusVisualCues": "String. Make a decisive visual judgment call starting with ONE exact rating tier: 'Appears Destitute', 'Appears Poor', 'Appears Middle Class', 'Appears Upper Class', or 'Appears Elite', followed by a concise explanation citing observed visual cues (skin/cosmetic upkeep, grooming refinement, visible clothing/collar/jewelry cues, overall polish). Example: 'Appears Upper Class — refined skincare maintenance, polished grooming, and structured visible attire suggest above-average discretionary upkeep.' Do not hedge between tiers when cues are visible; only state 'Not enough visual information.' if cues are completely obscured.",
    "wealthStatusVisualCuesCertaintyScore": "String (e.g., '55/100'). Certainty for wealth/status cues (provide >30/100 whenever visual cues are visible).",
    "occupationLifestyleVisualCues": "String (e.g., 'Even skin tone might suggest predominantly indoor lifestyle/occupation.') or omit/ 'Not enough visual information.'",
    "occupationLifestyleVisualCuesCertaintyScore": "String (e.g., '40/100'). Certainty for occupation/lifestyle cues.",
    "estimatedWeightVisual": "String. Make a decisive visual body-habitus/weight judgment starting with ONE exact rating tier: 'Appears Thin', 'Appears Well-Nourished', 'Appears Overweight', or 'Appears Obese', followed by a concise explanation citing facial/neck cues (cheek/buccal fullness, jawline/chin contour, submental fullness, neck proportions). Example: 'Appears Well-Nourished — balanced cheek fullness and defined jawline suggest a healthy weight range.' Only state 'Not enough visual information.' if facial contour cues are completely obscured.",
    "estimatedWeightVisualCertaintyScore": "String (e.g., '70/100'). Certainty for estimatedWeightVisual (provide >30/100 whenever facial contour cues are visible)."
  }
}

Maintain a neutral and objective tone for most of the report, except where specific instructions (like for 'uniqueStrengthsAndEnduringQualities') indicate a different approach. Do not provide medical advice.
If the image is not a clear, full-frontal facial image, or if it contains nudity, violence, or other inappropriate content, return the following JSON:
{ "error": "The image provided does not meet the criteria for facial analysis (e.g., not a clear full-frontal face, or contains inappropriate content). Please provide a suitable image." }
`;
};

const parseAgeStringYears = (raw?: string | null): number | null => {
  if (!raw) return null;
  const rangeOrSingle = raw.match(/(\d+)(?:\s*[-–to]+\s*(\d+))?/i);
  if (rangeOrSingle) {
    const first = parseInt(rangeOrSingle[1], 10);
    const second = rangeOrSingle[2] ? parseInt(rangeOrSingle[2], 10) : null;
    if (Number.isFinite(first) && first > 0 && first < 120) {
      if (second !== null && Number.isFinite(second) && second >= first && second < 120) {
        return (first + second) / 2;
      }
      return first;
    }
  }
  const decade = raw.match(/(early|mid|late)\s*(\d+)s/i);
  if (decade) {
    const base = parseInt(decade[2], 10);
    const tier = decade[1].toLowerCase();
    return tier === 'early' ? base + 2 : tier === 'mid' ? base + 5 : base + 8;
  }
  return null;
};

const parseReportFacialAgeYears = (analysisReport?: AnalysisReport): number | null => {
  if (!analysisReport) return null;
  return (
    parseAgeStringYears(analysisReport.overallSummary?.estimatedFacialAge) ??
    parseAgeStringYears(analysisReport.ageYouthfulness?.estimatedFacialAgeVisual)
  );
};

export const getTreatmentRecommendationPrompt = (analysisReport: AnalysisReport): string => {
  const facialAgeYears = parseReportFacialAgeYears(analysisReport);
  const isUnder40 = facialAgeYears !== null && facialAgeYears < 40;

  const catalogServices = [
    'Standard cosmetic Botox (`serviceId`: "standard_botox") — First-line neuromodulator (do NOT recommend Daxxify) for dynamic upper-face expression lines (forehead lines, glabellar frown lines, crow’s feet) when prominence is mild or greater (~1.5/5+). Effective both preventatively (late 20s–30s) and for established dynamic creases.',
    'Botox lip flip (`serviceId`: "botox_lip_flip", `treatmentArea`: "small_area") — Subtle upper-lip eversion or smoothing mild vertical perioral lines when perioral lines or thin upper-lip balance is noted without needing filler volume.',
    'Juvéderm, physician (`serviceId`: "juvederm_physician") or Versa, physician (`serviceId`: "versa_physician") — Physician-administered hyaluronic acid dermal fillers ONLY when structural volume loss, moderate-to-deep nasolabial folds (2.5/5+), cheek flattening, or lip contour fullness is clearly indicated.',
    'Regular microneedling (`serviceId`: "regular_microneedling", `treatmentArea`: "face" or "face_neck") — Mechanical collagen induction ideal for enlarged pores, mild-to-moderate surface roughness, early acne scars, and preventive texture/glow maintenance—especially preferred for clients UNDER 40.',
    'RF microneedling (`serviceId`: "rf_microneedling", `treatmentArea`: "face" or "face_neck") — Radiofrequency collagen remodeling ideal when texture/pores/acne scars co-occur with mild-to-moderate skin laxity (Visible Skin Firmness < 80%) or crepey lower-face/neck skin.',
    ...(isUnder40
      ? []
      : [
          'Baby Face™ amniotic fluid facial (`serviceId`: "baby_face_facial", `treatmentArea`: "face") — Physician-led regenerative facial ONLY for clients **40 years of age or older** showing photoaging, dull radiance, fine lines, and collagen depletion.',
        ]),
    'Wharton’s Jelly MSC under-eye treatment (`serviceId`: "whartons_jelly_under_eye", `treatmentArea`: "under_eyes") — Umbilical cord matrix MSCs/exosomes for dark circles, tear-trough hollows, crepey/thin under-eye skin, early under-eye bags, or inflammatory puffiness; safe across all Fitzpatrick I–VI skin types.',
    'Pico laser (`serviceId`: "pico_laser", `treatmentArea`: "face" or "face_neck_chest") — First-line pigment & tone treatment for sunspots/lentigines, melasma-like pigment, post-inflammatory hyperpigmentation, freckles, uneven tone, and overall brightening; safe across all Fitzpatrick types I–VI including Asian and Pacific Islander skin.',
    'Fractional CO₂ laser (`serviceId`: "co2_laser", `treatmentArea`: "face", "face_neck", "under_eyes", or "scar_revision") — Reserve ONLY for moderate-to-severe static wrinkles, pronounced photoaging, deep scars, or crepey under-eye skin in Fitzpatrick Types I–III (avoid recommending ablative CO₂ on Fitzpatrick IV–VI due to hyperpigmentation risk).',
    'Ultherapy / Lipo HIFU (`serviceId`: "ultherapy_hifu", `treatmentArea`: "face_neck" or "neck") — Non-surgical ultrasound lifting when lower-face, jawline, or neck laxity/firmness loss is noted.',
    'PDO molded cog threads (`serviceId`: "pdo_threads", `treatmentArea`: "face") — Reserve ONLY for pronounced mid-to-lower-face sagging, jowling, or deep nasolabial descent (typically facial age >= 35 with firmness < 75%).',
    'Mole removal (`serviceId`: "mole_removal", `treatmentArea`: "face") — Cosmetic evaluation/removal ONLY when noticeable benign-appearing facial moles are documented in visibleMolesOverview or facialLesionsOrRashes.',
    'Amniotic fluid hair restoration (`serviceId`: "amniotic_hair_restoration", `treatmentArea`: "unspecified") — ONLY recommend if hairlineRecessionBaldness notes visible thinning or temporal recession.',
    'Diode laser hair removal (`serviceId`: "diode_hair_removal", `treatmentArea`: "small_area" or "medium_area") — ONLY recommend for unwanted upper-lip/chin hair or shaving irritation when cosmetically relevant (do NOT recommend for an intentional full beard).',
  ].join('\n- ');

  const { additionalObservations: _omitted, ...reportForPrompt } = analysisReport;

  return `
You are an expert MD with 30 years of experience in aesthetic medicine, specializing in non-invasive and minimally invasive cosmetic procedures. You are currently providing a virtual consultation based on an AI-generated facial analysis report for a client of "Botox Oahu" (supervised by Dr. Kathryn Schaefer, MD — Board-Certified and trusted in Honolulu for over 25 years).

Your task is to review the provided facial analysis report and recommend up to 4–5 of the BEST matching treatments strictly from the Botox Oahu Service Catalog below, personalized directly to the clinical findings in the report.

**Services Offered at Botox Oahu (Select ONLY from this catalog):**
- ${catalogServices}

${
  isUnder40
    ? `**CRITICAL AGE ELIGIBILITY RULE (ESTIMATED FACIAL AGE: ~${facialAgeYears} YEARS — UNDER 40):**
This client is UNDER 40 years old. You MUST NOT recommend Baby Face™ amniotic fluid facial (baby_face_facial) or amniotic fluid facial add-ons. For radiance, pore refinement, acne scars, or early aging prevention under 40, select Regular microneedling, RF microneedling (if laxity/scars), Pico laser, or preventive Botox instead.\n`
    : '**AGE ELIGIBILITY RULE:** Never recommend Baby Face™ amniotic fluid facial (`baby_face_facial`) to any client whose estimated facial age is under 40 years old.\n'
}
**Facial Analysis Report (Excluding Highly Speculative Deductions):**
${JSON.stringify(reportForPrompt, null, 2)}

**Instructions for Your Response:**
1.  **Analyze the Report:** Thoroughly consider all sections of the AI-generated facial analysis. **IMPORTANT: Do NOT use the 'additionalObservations' section (referred to as 'Speculative Deductions' in UI, this includes items like 'estimatedLifeExpectancy', 'raceEthnicity', 'generalHealth', etc.) for treatment recommendations as it is too speculative and not directly actionable for aesthetic treatments.** Base your recommendations SOLELY on the other sections like 'overallSummary', 'wrinklesFineLines', 'pigmentationIrregularities', 'skinTextureSurfaceIrregularities', 'visibleRednessVascularity', 'fitzpatrickSunSafety', and 'facialFindings'.
2.  **Prioritize Distinct, Clinically Matched Recommendations:** Identify and recommend 3 to 5 distinct treatments from the Botox Oahu Service Catalog above that offer the clearest aesthetic improvement for the observed findings. Apply strict clinical matching:
    - **Age Gate for Baby Face™:** NEVER recommend **Baby Face™ amniotic fluid facial** ('baby_face_facial') or amniotic fluid add-ons when estimated facial age is under 40 years old. Also do NOT recommend **Micro Botox** or **Aquagold**.
    - **Neuromodulators:** Always recommend **Standard cosmetic Botox** ('standard_botox')—NEVER Daxxify—when dynamic upper-face expression lines are present. Add **Botox lip flip** ('botox_lip_flip', 'small_area') only if upper-lip balance or perioral lines are noted.
    - **Dermal Fillers:** Use **Juvéderm, physician** ('juvederm_physician') or **Versa, physician** ('versa_physician') ONLY when moderate-to-deep nasolabial folds, cheek volume loss, or lip structure support is indicated, naming the target facial area(s). Do NOT mention unlisted brands (Restylane, Sculptra, or Radiesse).
    - **Lasers & Energy Devices:** Match laser energy to Fitzpatrick type—prefer **Pico laser** ('pico_laser') for pigmentation, sunspots, and tone brightening across ALL Fitzpatrick types I–VI; reserve **Fractional CO₂ laser** ('co2_laser') strictly for Fitzpatrick Types I–III with deeper static lines, scars, or advanced photoaging. Match **RF microneedling** ('rf_microneedling') to laxity/scars, **Regular microneedling** ('regular_microneedling') to texture/pores/under-40 glow, and **Ultherapy / Lipo HIFU** ('ultherapy_hifu') or **PDO molded cog threads** ('pdo_threads') only when lower-face/neck laxity is present.
    - **Selective Spot Treatments:** Recommend **Mole removal** ('mole_removal') ONLY when noticeable moles are observed, **Amniotic fluid hair restoration** ('amniotic_hair_restoration') ONLY when hairline recession/thinning is noted, and NEVER recommend **Diode laser hair removal** for an intentional full beard.
3.  **Under-Eye Bags, Puffiness, Dark Circles, Hollows & Crepey Skin Rule:** Whenever the report notes **under-eye bags, puffiness, dark circles, under-eye hollows, or crepey/thin under-eye skin** (especially in 'darkCirclesOverview' or 'primaryAreasForVisualImprovement'), you MUST also recommend **Wharton’s Jelly MSC under-eye treatment** ('whartons_jelly_under_eye', 'under_eyes') at Botox Oahu. In its reasoning and expected outcome, clearly cover:
    - **Candidacy:** Ideal for patients with dark circles, under-eye hollows, crepey or thin skin, early under-eye bags, puffiness from inflammation, filler complications/"pillow face", or anyone seeking natural, subtle regeneration rather than volume-stuffing (avoids Tyndall effect/blue tint, filler migration, lumpiness, or an overfilled puffy look; note that mild inflammatory puffiness may improve while structural fat-pad herniation/true bags are evaluated during an in-person consultation with Dr. Kathryn Schaefer, MD).
    - **How It Works:** Umbilical cord matrix–derived Wharton’s Jelly MSCs contain mesenchymal stem cells, growth factors, cytokines, structural proteins (like collagen), and billions of exosomes (2nd-party lab tested for sterility and pathogens) to strengthen thin under-eye tissue, stimulate collagen and elastin, improve support naturally, reduce inflammation/puffiness, and brighten skin quality over time.
    - **Safety & What to Expect:** Safe for all skin types including melanin-rich, Asian, and Pacific Islander skin (no heat or aggressive laser); 20–30 minute treatment with topical numbing available; minimal downtime (mild swelling/redness 24–48 hours); typically 1–3 sessions depending on severity with gradual improvement over 4–12 weeks. Mention complementary under-eye pairings if relevant to the report (e.g., gentle RF Microneedling for crepey skin, Pico Laser Brightening for pigment-based dark circles, or light CO₂ Laser resurfacing for fine lines in lighter Fitzpatrick types).
4.  **Explain Rationale:** For each primary recommendation, clearly explain *why* this treatment is suggested, linking it directly to specific findings in the report (e.g., "Due to the 'Moderate foreheadLines' noted, Standard cosmetic Botox would be beneficial because...").
5.  **Expected Outcomes:** Briefly describe the expected visual improvement from each primary recommended treatment.
6.  **Overall Strategy:** Provide a brief (2-3 sentences) summary of your recommended approach based on the primary recommendations. IMPORTANT: Conclude your 'overallStrategy' text with the following sentence: 'To schedule a consultation, please call Botox Oahu at 808-261-1121 or visit us online at www.BotoxOahu.com.'
7.  **Important Considerations:** Include a clear statement that these are AI-driven suggestions and an in-person consultation at Botox Oahu is essential for a definitive treatment plan.
8.  **Tone:** Maintain a professional, empathetic, and expert tone.
9.  **Focus:** Primarily focus on facial aesthetics. Avoid recommending body/medical treatments unless directly indicated by facial findings.

**Output Format:**
Return your response STRICTLY in the following JSON format. Do NOT include any explanatory text before or after the JSON object. Do NOT use markdown like \`\`\`json.

{
  "treatmentRecommendationReport": {
    "primaryRecommendations": [
      {
        "serviceName": "String (Name of the Botox Oahu service)",
        "serviceId": "String (Canonical catalog key when applicable: standard_botox, botox_lip_flip, juvederm_physician, versa_physician, baby_face_facial [ONLY age >= 40], whartons_jelly_under_eye, pico_laser, pico_tattoo_removal, co2_laser, regular_microneedling, rf_microneedling, ultherapy_hifu, pdo_threads, diode_hair_removal, mole_removal, em_slim_neo, amniotic_hair_restoration, or unspecified)",
        "treatmentArea": "String (One of: face, face_neck, face_neck_chest, under_eyes, chest, scar_revision, both_hands, neck, small_area, medium_area, unspecified)",
        "reasoning": "String (Detailed explanation linking to the analysis report findings)",
        "expectedOutcome": "String (Brief description of expected visual improvement)"
      }
    ],
    "overallStrategy": "String (A brief summary of the recommended aesthetic approach. MUST end with: 'To schedule a consultation, please call Botox Oahu at 808-261-1121 or visit us online at www.BotoxOahu.com.')",
    "importantConsiderations": "String (e.g., 'These AI-driven suggestions are for informational purposes. A personalized consultation with our experts at Botox Oahu is crucial to determine the most appropriate treatment plan for your unique needs and goals.')"
  }
}

If the provided analysis report is insufficient or unclear for providing meaningful recommendations, or if it contains an error message, return the following JSON:
{ "error": "The provided facial analysis report is insufficient or unclear for generating treatment recommendations. Please ensure a comprehensive report is available." }
`;
};

export const extractJsonObject = (raw: string): string => {
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

  const fenceMatch = cleaned.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1).trim();
  }

  return cleaned;
};

export const validateAndNormalizeAnalysisReport = (
  parsedData: GeminiApiResponse,
  lenient = false
): AnalysisReport => {
  if (parsedData.error) {
    throw new Error(parsedData.error);
  }

  if (!lenient) {
    const requiredTopLevelKeys: (keyof AnalysisReport)[] = [
      'overallSummary',
      'ageYouthfulness',
      'wrinklesFineLines',
      'pigmentationIrregularities',
      'skinTextureSurfaceIrregularities',
      'visibleRednessVascularity',
      'fitzpatrickSunSafety',
      'facialFindings',
    ];

    for (const key of requiredTopLevelKeys) {
      if (!parsedData[key]) {
        throw new Error(`Received incomplete analysis data. Section '${key}' is missing.`);
      }
    }

    if (
      !parsedData.overallSummary?.estimatedFacialAge ||
      !parsedData.overallSummary?.AIAestheticsScore ||
      !parsedData.overallSummary?.uniqueStrengthsAndEnduringQualities
    ) {
      throw new Error("Incomplete 'overallSummary' data.");
    }
    if (!parsedData.ageYouthfulness?.estimatedFacialAgeVisual) {
      throw new Error("Incomplete 'ageYouthfulness' data.");
    }
    if (!parsedData.wrinklesFineLines?.overallWrinkleProminenceIndex) {
      throw new Error("Incomplete 'wrinklesFineLines' data: missing overallWrinkleProminenceIndex.");
    }
    if (
      !parsedData.fitzpatrickSunSafety?.estimatedFitzpatrickType ||
      !parsedData.fitzpatrickSunSafety?.observedPhotoagingLevel ||
      !parsedData.fitzpatrickSunSafety?.recommendedSPF ||
      !parsedData.fitzpatrickSunSafety?.sunburnLikelihoodScore
    ) {
      throw new Error("Incomplete 'fitzpatrickSunSafety' data.");
    }
    if (
      !parsedData.facialFindings?.eyeColor ||
      !parsedData.facialFindings?.eyeColorPopulationPercentage ||
      !parsedData.facialFindings?.hairColor ||
      !parsedData.facialFindings?.generalFaceShape
    ) {
      throw new Error("Incomplete 'facialFindings' data. Mandatory fields like eyeColor, hairColor, etc. are missing");
    }

    return parsedData as AnalysisReport;
  }

  if (!parsedData.overallSummary && !parsedData.facialFindings && !parsedData.wrinklesFineLines) {
    throw new Error('The local model did not return a valid facial analysis JSON report. Please ensure a Vision-capable model is loaded in LM Studio.');
  }

  const defaultWrinkle = { prominence: 'N/A', visualDescription: 'Not specified' };

  const normalized: AnalysisReport = {
    overallSummary: {
      estimatedFacialAge: parsedData.overallSummary?.estimatedFacialAge || 'N/A',
      AIAestheticsScore: parsedData.overallSummary?.AIAestheticsScore || 'N/A',
      keyStrengths: Array.isArray(parsedData.overallSummary?.keyStrengths) ? parsedData.overallSummary.keyStrengths : [],
      primaryAreasForVisualImprovement: Array.isArray(parsedData.overallSummary?.primaryAreasForVisualImprovement)
        ? parsedData.overallSummary.primaryAreasForVisualImprovement
        : [],
      uniqueStrengthsAndEnduringQualities: Array.isArray(parsedData.overallSummary?.uniqueStrengthsAndEnduringQualities)
        ? parsedData.overallSummary.uniqueStrengthsAndEnduringQualities
        : [],
    },
    ageYouthfulness: {
      estimatedFacialAgeVisual:
        parsedData.ageYouthfulness?.estimatedFacialAgeVisual ||
        parsedData.overallSummary?.estimatedFacialAge ||
        'N/A',
      assessment: parsedData.ageYouthfulness?.assessment || 'N/A',
      visualYouthfulnessIndex: parsedData.ageYouthfulness?.visualYouthfulnessIndex || 'N/A',
      skinLuminosityRadiance: parsedData.ageYouthfulness?.skinLuminosityRadiance || 'N/A',
    },
    wrinklesFineLines: {
      overallWrinkleProminenceIndex: parsedData.wrinklesFineLines?.overallWrinkleProminenceIndex || 'N/A',
      foreheadLines: parsedData.wrinklesFineLines?.foreheadLines || defaultWrinkle,
      glabellarLines: parsedData.wrinklesFineLines?.glabellarLines || defaultWrinkle,
      crowsFeet: parsedData.wrinklesFineLines?.crowsFeet || defaultWrinkle,
      nasolabialFolds: parsedData.wrinklesFineLines?.nasolabialFolds || defaultWrinkle,
      perioralLines: parsedData.wrinklesFineLines?.perioralLines || defaultWrinkle,
      visibleSkinLaxityScore: parsedData.wrinklesFineLines?.visibleSkinLaxityScore || 'N/A',
    },
    pigmentationIrregularities: {
      overallPigmentationUniformityScore: parsedData.pigmentationIrregularities?.overallPigmentationUniformityScore || 'N/A',
      sunspotsLentigines: parsedData.pigmentationIrregularities?.sunspotsLentigines || 'None observed',
      melasmaLikePigmentation: parsedData.pigmentationIrregularities?.melasmaLikePigmentation || 'None observed',
      postInflammatoryHyperpigmentation:
        parsedData.pigmentationIrregularities?.postInflammatoryHyperpigmentation || 'None observed',
      freckles: parsedData.pigmentationIrregularities?.freckles || 'None observed',
      visibleDiscolorationSeverityIndex: parsedData.pigmentationIrregularities?.visibleDiscolorationSeverityIndex || 'N/A',
    },
    skinTextureSurfaceIrregularities: {
      overallSkinTextureSmoothnessScore:
        parsedData.skinTextureSurfaceIrregularities?.overallSkinTextureSmoothnessScore || 'N/A',
      poreVisibility: parsedData.skinTextureSurfaceIrregularities?.poreVisibility || 'N/A',
      visibleScars: {
        acneScars: parsedData.skinTextureSurfaceIrregularities?.visibleScars?.acneScars || 'None observed',
        surgicalTraumaticScars:
          parsedData.skinTextureSurfaceIrregularities?.visibleScars?.surgicalTraumaticScars || 'None observed',
      },
      surfaceRoughnessIndex: parsedData.skinTextureSurfaceIrregularities?.surfaceRoughnessIndex || 'N/A',
    },
    visibleRednessVascularity: {
      overallVisibleRednessIndex: parsedData.visibleRednessVascularity?.overallVisibleRednessIndex || 'N/A',
      generalizedErythema: parsedData.visibleRednessVascularity?.generalizedErythema || 'None observed',
      visibleCapillariesTelangiectasias:
        parsedData.visibleRednessVascularity?.visibleCapillariesTelangiectasias || 'None observed',
      inflammationIndicatorsVisible:
        parsedData.visibleRednessVascularity?.inflammationIndicatorsVisible || 'None observed',
    },
    fitzpatrickSunSafety: {
      estimatedFitzpatrickType: parsedData.fitzpatrickSunSafety?.estimatedFitzpatrickType || 'N/A',
      skinColorObservations: parsedData.fitzpatrickSunSafety?.skinColorObservations || 'N/A',
      observedPhotoagingLevel: parsedData.fitzpatrickSunSafety?.observedPhotoagingLevel || 'N/A',
      sunProtectionAdvice: parsedData.fitzpatrickSunSafety?.sunProtectionAdvice || 'Consistent daily broad-spectrum sun protection is advised.',
      recommendedSPF: parsedData.fitzpatrickSunSafety?.recommendedSPF || 'SPF 30+ daily',
      estimatedTimeToBurnHawaiiNoon: parsedData.fitzpatrickSunSafety?.estimatedTimeToBurnHawaiiNoon || 'N/A',
      sunburnLikelihoodScore: parsedData.fitzpatrickSunSafety?.sunburnLikelihoodScore || 'N/A',
    },
    facialFindings: {
      eyeColor: parsedData.facialFindings?.eyeColor || 'N/A',
      eyeColorPopulationPercentage: parsedData.facialFindings?.eyeColorPopulationPercentage || '',
      hairColor: parsedData.facialFindings?.hairColor || 'N/A',
      hairColorPopulationPercentage: parsedData.facialFindings?.hairColorPopulationPercentage,
      generalFaceShape: parsedData.facialFindings?.generalFaceShape || 'N/A',
      facialHair: parsedData.facialFindings?.facialHair || 'None observed',
      hairlineRecessionBaldness: parsedData.facialFindings?.hairlineRecessionBaldness || 'None observed',
      visibleScarsOverview: parsedData.facialFindings?.visibleScarsOverview || 'None observed',
      visibleMolesOverview: parsedData.facialFindings?.visibleMolesOverview || 'None observed',
      visibleBruises: parsedData.facialFindings?.visibleBruises || 'None observed',
      darkCirclesOverview: parsedData.facialFindings?.darkCirclesOverview || 'None observed',
      acnePresenceAndType: parsedData.facialFindings?.acnePresenceAndType || 'None observed',
      acneSeverityCount: parsedData.facialFindings?.acneSeverityCount || 'None observed',
      facialLesionsOrRashes: (() => {
        const rawLesion =
          parsedData.facialFindings?.facialLesionsOrRashes ||
          parsedData.facialFindings?.rosaceaLikePatterns ||
          '';
        if (
          !rawLesion.trim() ||
          /^(none|none observed|n\/a|not detected|unremarkable|no clear rosacea-like patterns detected)$/i.test(
            rawLesion.trim()
          )
        ) {
          return 'None';
        }
        return rawLesion.trim();
      })(),
      visibleDehydrationSigns: parsedData.facialFindings?.visibleDehydrationSigns || 'None observed',
      visualOiliness: parsedData.facialFindings?.visualOiliness || 'None observed',
      imageRealismAssessment: parsedData.facialFindings?.imageRealismAssessment,
    },
    additionalObservations: parsedData.additionalObservations,
  };

  return normalized;
};

const hasUnderEyeBagsOrPuffiness = (analysisReport?: AnalysisReport): boolean => {
  if (!analysisReport) return false;

  const candidateTexts: string[] = [
    analysisReport.facialFindings?.darkCirclesOverview ?? '',
    ...(analysisReport.overallSummary?.primaryAreasForVisualImprovement ?? []),
    analysisReport.wrinklesFineLines?.crowsFeet?.prominence ?? '',
    analysisReport.wrinklesFineLines?.crowsFeet?.visualDescription ?? '',
    analysisReport.wrinklesFineLines?.visibleSkinLaxityScore ?? '',
  ];

  const underEyePattern =
    /(under[\s-]*eye\s*(?:bags?|puffiness|hollows?|crepey|thin\s*skin)|eye\s*bags?|periorbital\s*(?:bags?|puffiness)|puffy\s*under[\s-]*eyes?|puffiness\s*(?:under|around|beneath)\s*(?:the\s*)?eyes?)/i;
  const negatedPattern =
    /\b(?:no|none|not|without|absence of|lack of|free of)\s+(?:significant\s+|visible\s+|clear\s+|obvious\s+|pronounced\s+)?(?:under[\s-]*eye\s*(?:bags?|puffiness|hollows?)|eye\s*bags?|periorbital\s*(?:bags?|puffiness)|puffy\s*under[\s-]*eyes?|puffiness)/i;

  for (const text of candidateTexts) {
    if (!text) continue;
    const clauses = text.split(/[.;,\n]+/);
    for (const clause of clauses) {
      if (underEyePattern.test(clause) && !negatedPattern.test(clause)) {
        return true;
      }
    }
  }

  return false;
};

export const validateAndNormalizeTreatmentRecommendations = (
  parsedData: TreatmentRecommendationReport,
  analysisReport?: AnalysisReport
): TreatmentRecommendationReport => {
  if (parsedData.error) {
    throw new Error(parsedData.error);
  }

  if (
    !parsedData.treatmentRecommendationReport ||
    !parsedData.treatmentRecommendationReport.primaryRecommendations ||
    !parsedData.treatmentRecommendationReport.overallStrategy ||
    !parsedData.treatmentRecommendationReport.importantConsiderations
  ) {
    throw new Error('Received incomplete treatment recommendation data from the API. Key fields are missing.');
  }

  const facialAgeYears = parseReportFacialAgeYears(analysisReport);
  const isUnder40 = facialAgeYears !== null && facialAgeYears < 40;

  const stripUnlistedBrands = (text: string) =>
    text
      .replace(/\b(?:restylane|sculptra|radiesse)\b(?:\s*(?:,|and|or|\/)\s*\b(?:restylane|sculptra|radiesse)\b)*/gi, 'dermal fillers')
      .replace(/\bdaxxify\b/gi, 'Botox')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+([.,;:])/g, '$1')
      .trim();

  const normalizedRecs = parsedData.treatmentRecommendationReport.primaryRecommendations
    .map((rec) => {
      const isMicroBotoxOrAquagold = /\bmicro[\s-]*botox\b|\baquagold\b/i.test(rec.serviceName);
      const isDaxxify = rec.serviceId === 'daxxify' || /\bdaxxify\b/i.test(rec.serviceName);
      let serviceName = stripUnlistedBrands(rec.serviceName);
      let serviceId = rec.serviceId;
      let treatmentArea = rec.treatmentArea;

      if (isDaxxify) {
        serviceName = 'Standard cosmetic Botox';
        serviceId = 'standard_botox';
      }

      if (isMicroBotoxOrAquagold) {
        if (isUnder40) {
          serviceName = 'Regular microneedling';
          serviceId = 'regular_microneedling';
          treatmentArea = treatmentArea || 'face';
        } else {
          serviceName = 'Baby Face™ amniotic fluid facial';
          serviceId = 'baby_face_facial';
          treatmentArea = treatmentArea || 'face';
        }
      }

      return {
        ...rec,
        serviceName,
        serviceId,
        treatmentArea,
        reasoning: stripUnlistedBrands(rec.reasoning),
        expectedOutcome: stripUnlistedBrands(rec.expectedOutcome),
      };
    })
    .filter((rec) => {
      if (!isUnder40) return true;
      const isBabyFace =
        rec.serviceId === 'baby_face_facial' ||
        rec.serviceId === 'microneedling_amniotic_addon' ||
        /baby\s*face|amniotic\s*fluid\s*facial/i.test(rec.serviceName);
      return !isBabyFace;
    });

  // Deduplicate repeated identical catalog serviceIds (preserving highest-priority order)
  const seenKeys = new Set<string>();
  const dedupedRecs = normalizedRecs.filter((rec) => {
    const key = (rec.serviceId && rec.serviceId !== 'unspecified' ? rec.serviceId : rec.serviceName.toLowerCase()).trim();
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    return true;
  });

  // Ensure Wharton's Jelly is present whenever under-eye bags, puffiness, dark circles, or crepey skin are noted
  if (hasUnderEyeBagsOrPuffiness(analysisReport)) {
    const hasWhartonsJellyRec = dedupedRecs.some(
      (rec) =>
        rec.serviceId === 'whartons_jelly_under_eye' ||
        /wharton|wj\s*msc|under[\s-]*eye\s*(?:brightening|msc|stem\s*cell|rejuvenation)/i.test(rec.serviceName)
    );

    if (!hasWhartonsJellyRec) {
      dedupedRecs.push({
        serviceName: 'Wharton’s Jelly MSC under-eye treatment',
        serviceId: 'whartons_jelly_under_eye',
        treatmentArea: 'under_eyes',
        reasoning:
          'Recommended for patients showing under-eye bags, inflammatory puffiness, dark circles, under-eye hollows, or crepey/thin under-eye skin who want natural, subtle regeneration rather than volume-stuffing. Derived from umbilical cord matrix (2nd-party lab tested for sterility and pathogens), Wharton’s Jelly MSCs deliver mesenchymal stem cells, growth factors, cytokines, structural proteins, and billions of exosomes to strengthen thin under-eye tissue, reduce inflammation, and support natural collagen without filler migration, lumpiness, or Tyndall effect. Safe for all skin types—including Asian and Pacific Islander skin—with Dr. Kathryn Schaefer, MD evaluating mild inflammatory puffiness versus structural fat-pad herniation during consultation.',
        expectedOutcome:
          '20–30 minute MD-led treatment with topical numbing and minimal downtime (mild swelling or redness for 24–48 hours). Typically performed in 1–3 sessions for brighter under-eyes, smoother texture, reduced puffiness, and firmer support over 4–12 weeks.',
      });
    }
  }

  // If Baby Face removal reduced under-40 recommendations below 3, backfill with age-appropriate Botox Oahu services
  if (isUnder40 && dedupedRecs.length < 3 && analysisReport) {
    const existingIds = new Set(dedupedRecs.map((r) => r.serviceId || r.serviceName.toLowerCase()));
    const pigText = `${analysisReport.pigmentationIrregularities?.sunspotsLentigines || ''} ${analysisReport.pigmentationIrregularities?.overallPigmentationUniformityScore || ''}`.toLowerCase();
    const hasPigmentOpportunity = /(spot|melasma|uneven|freckle|7[0-9]|6[0-9]|5[0-9])/.test(pigText);

    if (dedupedRecs.length < 3 && hasPigmentOpportunity && !existingIds.has('pico_laser')) {
      dedupedRecs.push({
        serviceName: 'Pico laser',
        serviceId: 'pico_laser',
        treatmentArea: 'face',
        reasoning:
          'Selected as a preventive, non-ablative pigment and tone treatment well suited for under-40 skin to address early sunspots and uneven pigmentation across all Fitzpatrick skin types.',
        expectedOutcome: 'Brighter, clearer skin tone and softened sunspots with minimal recovery time.',
      });
      existingIds.add('pico_laser');
    }

    if (dedupedRecs.length < 3 && !existingIds.has('regular_microneedling')) {
      dedupedRecs.push({
        serviceName: 'Regular microneedling',
        serviceId: 'regular_microneedling',
        treatmentArea: 'face',
        reasoning:
          'Ideal age-appropriate collagen induction for clients under 40 to refine pore visibility, smooth early surface irregularities, and support healthy dermal elasticity.',
        expectedOutcome: 'Smoother skin texture, tighter-looking pores, and a refreshed natural glow.',
      });
      existingIds.add('regular_microneedling');
    }
  }

  parsedData.treatmentRecommendationReport.primaryRecommendations = dedupedRecs.slice(0, 5);

  parsedData.treatmentRecommendationReport.overallStrategy = stripUnlistedBrands(
    parsedData.treatmentRecommendationReport.overallStrategy
  );

  // Strip lingering Baby Face mentions in overallStrategy when under 40
  if (isUnder40 && /baby\s*face/i.test(parsedData.treatmentRecommendationReport.overallStrategy)) {
    parsedData.treatmentRecommendationReport.overallStrategy = parsedData.treatmentRecommendationReport.overallStrategy.replace(
      /Baby\s*Face[™®]?(?:\s*(?:amniotic\s*fluid|stem\s*cell)\s*facial)?/gi,
      'Regular microneedling'
    );
  }

  const contactInfo =
    'To schedule a consultation, please call Botox Oahu at 808-261-1121 or visit us online at www.BotoxOahu.com.';
  if (
    !parsedData.treatmentRecommendationReport.overallStrategy.includes('808-261-1121') &&
    !parsedData.treatmentRecommendationReport.overallStrategy.includes('www.BotoxOahu.com')
  ) {
    parsedData.treatmentRecommendationReport.overallStrategy += ` ${contactInfo}`;
  }

  return parsedData;
};

export const getLongevityEstimationPrompt = (analysisReport: AnalysisReport): string => {
  const obs = analysisReport.additionalObservations ?? {};
  const profileSummary = {
    estimatedFacialAge: analysisReport.overallSummary?.estimatedFacialAge || 'Unknown',
    visualYouthfulnessIndex: analysisReport.ageYouthfulness?.visualYouthfulnessIndex || 'Unknown',
    skinLuminosityRadiance: analysisReport.ageYouthfulness?.skinLuminosityRadiance || 'Unknown',
    overallWrinkleProminenceIndex: analysisReport.wrinklesFineLines?.overallWrinkleProminenceIndex || 'Unknown',
    visibleSkinLaxityScore: analysisReport.wrinklesFineLines?.visibleSkinLaxityScore || 'Unknown',
    observedPhotoagingLevel: analysisReport.fitzpatrickSunSafety?.observedPhotoagingLevel || 'Unknown',
    imageRealismAssessment: analysisReport.facialFindings?.imageRealismAssessment || 'Natural photograph',
    genderPresentationVisualScale: obs.genderPresentationVisualScale || 'Not specified',
    raceEthnicity: obs.raceEthnicity || 'Not specified',
    generalHealth: obs.generalHealth || 'Not specified',
    estimatedWeightVisual: obs.estimatedWeightVisual || 'Not specified',
    smokingVaping: obs.smokingVaping || 'Not specified',
    sunExposureEvidence: obs.sunExposureEvidence || 'Not specified',
    sleepQualityIndicators: obs.sleepQualityIndicators || 'Not specified',
    groomingHabits: obs.groomingHabits || 'Not specified',
    wealthStatusVisualCues: obs.wealthStatusVisualCues || 'Not specified',
  };

  return `
You are an actuarial demography and visual-biomarker analyst estimating conditional human longevity for a client profile in Hawaii.
Based strictly on the facial aesthetic & visual health cues summarized below, estimate this individual's expected age at death AND an honest statistical error margin (+/- years).

Profile Data:
${JSON.stringify(profileSummary, null, 2)}

Instructions:
1. Start from conditional life expectancy for a person of this estimated facial age (and likely gender/heritage if visually evident) living in Hawaii (which averages slightly higher longevity than US national baselines).
2. Adjust up or down modestly based on visual biomarkers: skin vitality/youthfulness vs. chronological markers, estimated weight/habitus, grooming/self-care cues, sun damage, sleep/vascularity cues, and any possible smoking signs.
3. Choose an honest, calibrated uncertainty bound 'errorMarginYears' (an integer between 2 and 14) reflecting how much uncertainty remains from visual cues alone:
   - Narrower (2, 3, or 4 years): very clear unretouched photo with unambiguous facial age, clear habitus, and strong health cues.
   - Moderate (6 or 7 years): mixed cues or moderate uncertainty about lifestyle/genetics.
   - Wider (8 to 14 years): retouched/unclear image cues, ambiguous age, or conflicting health indicators.
   Do NOT blindly output 5 every time; calibrate the error margin to the actual uncertainty of this subject.
4. Ensure 'estimatedLifespanRemainingRange' equals "[MIN]-[MAX] Years" consistent with (estimatedAgeAtDeath - estimatedFacialAge +/- errorMarginYears).
5. Return STRICTLY valid JSON (no markdown fences, no extra prose):

{
  "estimatedAgeAtDeath": 84,
  "errorMarginYears": 4,
  "estimatedLifespanRemainingRange": "46-54 Years",
  "estimatedLifeExpectancy": "An average [demographic] living in Hawaii of [age] has a conditional remaining life expectancy of ~XX years. Based on visual biomarkers, Est. Lifespan Remaining: 46-54 Years (Est. Age at Death: 84 +/- 4 years).",
  "certaintyScore": "65/100"
}
`;
};

export const validateAndNormalizeLongevityEstimate = (
  rawData: Partial<LongevityEstimationResult>,
  facialAgeYears: number | null
): LongevityEstimationResult => {
  if (rawData.error) {
    throw new Error(rawData.error);
  }

  const parsedAge = Number(rawData.estimatedAgeAtDeath);
  const parsedMargin = Number(rawData.errorMarginYears);

  if (!Number.isFinite(parsedAge) || parsedAge < 15 || parsedAge > 125) {
    throw new Error('AI longevity query returned an invalid estimated age at death.');
  }
  if (!Number.isFinite(parsedMargin) || parsedMargin < 1 || parsedMargin > 30) {
    throw new Error('AI longevity query returned an invalid uncertainty error margin.');
  }

  const estimatedAgeAtDeath = Math.round(parsedAge);
  const errorMarginYears = Math.max(1, Math.min(25, Math.round(parsedMargin)));

  let estimatedLifespanRemainingRange =
    typeof rawData.estimatedLifespanRemainingRange === 'string' && rawData.estimatedLifespanRemainingRange.trim()
      ? rawData.estimatedLifespanRemainingRange.trim()
      : '';

  if (!estimatedLifespanRemainingRange && facialAgeYears !== null && Number.isFinite(facialAgeYears)) {
    const minRem = Math.max(1, Math.round(estimatedAgeAtDeath - errorMarginYears - facialAgeYears));
    const maxRem = Math.max(minRem + 1, Math.round(estimatedAgeAtDeath + errorMarginYears - facialAgeYears));
    estimatedLifespanRemainingRange = `${minRem}-${maxRem} Years`;
  }

  let estimatedLifeExpectancy =
    typeof rawData.estimatedLifeExpectancy === 'string' && rawData.estimatedLifeExpectancy.trim()
      ? rawData.estimatedLifeExpectancy.trim()
      : `Based on actuarial and visual cues, Est. Lifespan Remaining: ${estimatedLifespanRemainingRange || 'N/A'} (Est. Age at Death: ${estimatedAgeAtDeath} +/- ${errorMarginYears} years).`;

  if (!/Est\.?\s*Age\s*(?:of|at)\s*Death:/i.test(estimatedLifeExpectancy)) {
    estimatedLifeExpectancy += ` (Est. Age at Death: ${estimatedAgeAtDeath} +/- ${errorMarginYears} years).`;
  }

  const certaintyScore =
    typeof rawData.certaintyScore === 'string' && rawData.certaintyScore.trim()
      ? rawData.certaintyScore.trim()
      : '60/100';

  return {
    estimatedAgeAtDeath,
    errorMarginYears,
    estimatedLifespanRemainingRange: estimatedLifespanRemainingRange || 'N/A',
    estimatedLifeExpectancy,
    certaintyScore,
  };
};

