import type { AnalysisReport, PrimaryRecommendation } from '../types';

export interface CatalogAreaPrices {
  face?: string;
  face_neck?: string;
  face_neck_chest?: string;
  under_eyes?: string;
  chest?: string;
  lips?: string;
  both_hands?: string;
  scar_revision?: string;
  neck?: string;
  lower_abdomen?: string;
  full_abdomen?: string;
  arms?: string;
  full_body?: string;
  small_area?: string;
  medium_area?: string;
  large_area?: string;
}

export interface BotoxOahuCatalogEntry {
  serviceId: string;
  clinicService: string;
  defaultPrice: string;
  unspecifiedAreaPrice?: string;
  areas?: CatalogAreaPrices;
}

/**
 * Editable Botox Oahu Service & Price Catalog
 * Source: Owner-supplied Botox Oahu Price List, updated November 19, 2026.
 *
 * Rules:
 * - Use documented clinic average where one exists ($387 average per visit for Standard cosmetic Botox).
 * - Use actual listed price per session, area, syringe, or unit.
 * - Never infer taxes/fees, personalize unit/syringe doses from the portrait, or transfer prices across services.
 * - Unknown / unpriced procedures return "Confirm price with the clinic."
 */
export const BOTOX_OAHU_PRICE_CATALOG: Record<string, BotoxOahuCatalogEntry> = {
  standard_botox: {
    serviceId: 'standard_botox',
    clinicService: 'Standard cosmetic Botox',
    defaultPrice: '$380 average per visit (costs vary depending on units and injector).',
  },
  botox_nurse: {
    serviceId: 'botox_nurse',
    clinicService: 'Botox with nurse injector',
    defaultPrice: '1–19 units $14/unit, 20–39 units $13/unit, 40+ units $12/unit',
  },
  botox_physician: {
    serviceId: 'botox_physician',
    clinicService: 'Botox with physician',
    defaultPrice: '1–19 units $15/unit, 20–39 units $14/unit, 40+ units $13/unit',
  },
  botox_annual_package: {
    serviceId: 'botox_annual_package',
    clinicService: 'Botox annual package',
    defaultPrice:
      '$1,000 total for three 30-unit treatments spaced four months apart. Effective rate $11.11/unit (separate from visit average).',
  },
  micro_botox_face: {
    serviceId: 'micro_botox_face',
    clinicService: 'Micro Botox, face',
    defaultPrice: '$500 per session or $900 for two',
  },
  botox_lip_flip: {
    serviceId: 'botox_lip_flip',
    clinicService: 'Botox lip flip',
    defaultPrice: '$150 for up to 10 units, upper and lower lips as listed',
  },
  daxxify: {
    serviceId: 'daxxify',
    clinicService: 'Daxxify',
    defaultPrice: '$9/unit with nurse injector or $10/unit with physician',
  },
  juvederm_physician: {
    serviceId: 'juvederm_physician',
    clinicService: 'Juvéderm, physician',
    defaultPrice: '$800 per syringe',
  },
  versa_physician: {
    serviceId: 'versa_physician',
    clinicService: 'Versa, physician',
    defaultPrice: '$800 per syringe',
  },
  dermal_filler: {
    serviceId: 'dermal_filler',
    clinicService: 'Dermal fillers',
    defaultPrice: '$800 per syringe',
  },
  regular_microneedling: {
    serviceId: 'regular_microneedling',
    clinicService: 'Regular microneedling',
    defaultPrice: 'Face $500 or face and neck $800 per session. Save $100 on three treatments.',
    unspecifiedAreaPrice: 'Face $500 or face and neck $800 per session. Save $100 on three treatments.',
    areas: {
      face: 'Face $500 per session. Save $100 on three treatments.',
      face_neck: 'Face and neck $800 per session. Save $100 on three treatments.',
      chest: 'Chest $350 per session. Save $100 on three treatments.',
    },
  },
  rf_microneedling: {
    serviceId: 'rf_microneedling',
    clinicService: 'RF microneedling',
    defaultPrice: 'Face $600 or face and neck $900 per session. Save $100 on three treatments.',
    unspecifiedAreaPrice: 'Face $600 or face and neck $900 per session. Save $100 on three treatments.',
    areas: {
      face: 'Face $600 per session. Save $100 on three treatments.',
      face_neck: 'Face and neck $900 per session. Save $100 on three treatments.',
      chest: 'Chest $400 per session. Save $100 on three treatments.',
    },
  },
  microneedling_red_light: {
    serviceId: 'microneedling_red_light',
    clinicService: 'Red light add-on for microneedling',
    defaultPrice: 'Optional add-on: 10 minutes $15, 20 minutes $20, 30 minutes $30',
  },
  microneedling_amniotic_addon: {
    serviceId: 'microneedling_amniotic_addon',
    clinicService: 'Amniotic fluid add-on to microneedling',
    defaultPrice: '$850 per treatment',
  },
  baby_face_facial: {
    serviceId: 'baby_face_facial',
    clinicService: 'Baby Face™ amniotic fluid facial',
    defaultPrice: '$850 per treatment',
  },
  whartons_jelly_under_eye: {
    serviceId: 'whartons_jelly_under_eye',
    clinicService: 'Wharton’s Jelly MSC under-eye treatment',
    defaultPrice: '$850 per treatment',
  },
  pico_laser: {
    serviceId: 'pico_laser',
    clinicService: 'Pico laser',
    defaultPrice: 'Face $350 per session ($900 for three), or face, neck, and chest $500 per session ($1,350 for three)',
    unspecifiedAreaPrice:
      'Face $350 per session ($900 for three), or face, neck, and chest $500 per session ($1,350 for three)',
    areas: {
      face: 'Face $350 per session or $900 for three',
      face_neck_chest: 'Face, neck, and chest $500 per session or $1,350 for three',
    },
  },
  co2_laser: {
    serviceId: 'co2_laser',
    clinicService: 'Fractional CO₂ laser',
    defaultPrice: 'Face $2,000 per treatment or under-eyes $600 per treatment. Two-treatment package 10% off.',
    unspecifiedAreaPrice:
      'Face $2,000 per treatment or under-eyes $600 per treatment. Two-treatment package 10% off.',
    areas: {
      face: 'Face $2,000 per treatment. Two-treatment package 10% off.',
      face_neck: 'Face and neck $2,500 per treatment. Two-treatment package 10% off.',
      under_eyes: 'Under-eyes $600 per treatment. Two-treatment package 10% off.',
      both_hands: 'Both hands $1,000 per treatment. Two-treatment package 10% off.',
      scar_revision: '$500 per 5-inch scar per treatment. Three-treatment package 10% off.',
    },
  },
  ultherapy_hifu: {
    serviceId: 'ultherapy_hifu',
    clinicService: 'Ultherapy / Lipo HIFU',
    defaultPrice: 'Face and neck $300 or neck $150. Save $100 on three treatments.',
    unspecifiedAreaPrice: 'Face and neck $300 or neck $150. Save $100 on three treatments.',
    areas: {
      face_neck: 'Face and neck $300. Save $100 on three treatments.',
      neck: 'Neck $150. Save $100 on three treatments.',
      lower_abdomen: 'Lower abdomen $350. Save $100 on three treatments.',
      full_abdomen: 'Full abdomen $500. Save $100 on three treatments.',
      arms: 'Arms $300. Save $100 on three treatments.',
      full_body: 'Full-body option as listed $1,000. Save $100 on three treatments.',
    },
  },
  pdo_threads: {
    serviceId: 'pdo_threads',
    clinicService: 'PDO molded cog threads',
    defaultPrice:
      'Four $1,195, six $1,495, eight $1,795. Each additional thread in same procedure $150; additional area with four threads $900.',
  },
  diode_hair_removal: {
    serviceId: 'diode_hair_removal',
    clinicService: 'Diode laser hair removal',
    defaultPrice:
      'Small area $150 (e.g., lip or chin) or medium area $250 (e.g., full face/beard) per session. Buy three, get the fourth free.',
    unspecifiedAreaPrice:
      'Small area $150 (e.g., lip or chin) or medium area $250 (e.g., full face/beard) per session. Buy three, get the fourth free.',
    areas: {
      small_area: 'Small area (e.g., lip or chin) $150 per session. Buy three, get the fourth free.',
      medium_area: 'Medium area (e.g., full face/beard) $250 per session. Buy three, get the fourth free.',
      large_area: 'Large area $500 per session. Buy three, get the fourth free.',
    },
  },
  pico_tattoo_removal: {
    serviceId: 'pico_tattoo_removal',
    clinicService: 'Pico tattoo removal',
    defaultPrice: 'Under 10 cm² $200, 10–20 cm² $400, over 20 cm² $600 per session. Buy three, get the fourth free.',
  },
  mole_removal: {
    serviceId: 'mole_removal',
    clinicService: 'Mole removal',
    defaultPrice:
      '$75 for one (15 min), $200 for two to three (30 min), $400 for four to six (1 hr). Clinical evaluation determines appropriateness.',
  },
  em_slim_neo: {
    serviceId: 'em_slim_neo',
    clinicService: 'EM Slim Neo',
    defaultPrice:
      '$200 for one or $500 for four. Conditional GLP-1 patient rate $125 for one or $300 for four (subject to clinic-confirmed eligibility).',
  },
  amniotic_hair_restoration: {
    serviceId: 'amniotic_hair_restoration',
    clinicService: 'Amniotic fluid hair restoration',
    defaultPrice: '$850 per treatment',
  },
};

export const CONSULTATION_FOOTER_FEE_NOTE = 'Cosmetic consultation $150, applicable toward a procedure.';

type NormalizedArea = keyof CatalogAreaPrices | 'unspecified';

function normalizeAreaHint(areaRaw: string | undefined, text: string): NormalizedArea {
  const combined = `${areaRaw || ''} ${text}`.toLowerCase();

  if (/\b(?:scar|scar revision)\b/.test(combined)) return 'scar_revision';
  if (/\b(?:both\s+hands?|hands?)\b/.test(combined)) return 'both_hands';
  if (/face[\s,/]+neck[\s,/]+(?:and\s+)?(?:chest|d[eé]colletage)/.test(combined)) {
    return 'face_neck_chest';
  }
  if (/face[\s,/]+(?:and\s+)?neck/.test(combined)) return 'face_neck';
  if (/under[\s-]*eyes?|tear[\s-]*trough|periorbital|lower\s+eyelid/.test(combined)) return 'under_eyes';
  if (/\blower\s+abdomen\b/.test(combined)) return 'lower_abdomen';
  if (/\bfull\s+abdomen\b/.test(combined)) return 'full_abdomen';
  if (/\bfull[\s-]*body\b/.test(combined)) return 'full_body';
  if (/\barms?\b/.test(combined)) return 'arms';
  if (/\b(?:chest|d[eé]colletage)\b/.test(combined)) return 'chest';
  if (/\bneck\b/.test(combined)) return 'neck';
  if (/\b(?:lip\b|lips|chin|upper\s+lip)\b/.test(combined)) return 'small_area';
  if (/\b(?:full\s+face|beard)\b/.test(combined)) return 'medium_area';
  if (/\b(?:face|cheek|forehead|glabella|temples?|brow)\b/.test(combined)) return 'face';
  return 'unspecified';
}

function inferServiceId(rec: PrimaryRecommendation): string | null {
  if (rec.serviceId && BOTOX_OAHU_PRICE_CATALOG[rec.serviceId]) {
    return rec.serviceId;
  }

  const name = (rec.serviceName || '').toLowerCase();
  const context = `${name} ${rec.reasoning || ''} ${rec.expectedOutcome || ''}`.toLowerCase();

  if (/wharton|wj[\s-]*msc/.test(name) || (/wharton|umbilical cord matrix/.test(context) && /under[\s-]*eye/.test(name))) {
    return 'whartons_jelly_under_eye';
  }
  if (/baby\s*face/.test(name)) {
    return 'baby_face_facial';
  }
  if (/daxxify/.test(name)) {
    return 'daxxify';
  }
  if (/lip\s*flip/.test(name)) {
    return 'botox_lip_flip';
  }
  if (/micro[\s-]*botox/.test(name)) {
    return 'micro_botox_face';
  }
  if (/botox\s+annual|annual\s+package/.test(name)) {
    return 'botox_annual_package';
  }
  if (/\bbotox\b/.test(name)) {
    if (/physician/.test(name) && !/nurse/.test(name)) return 'botox_physician';
    if (/nurse/.test(name) && !/physician/.test(name)) return 'botox_nurse';
    return 'standard_botox';
  }
  if (/juv[eé]derm/.test(name)) {
    return 'juvederm_physician';
  }
  if (/\bversa\b/.test(name)) {
    return 'versa_physician';
  }
  if (/dermal\s*fillers?|\bfiller\b/.test(name)) {
    return 'dermal_filler';
  }
  if (/pico/.test(name) && /tattoo/.test(context)) {
    return 'pico_tattoo_removal';
  }
  if (/pico/.test(name)) {
    return 'pico_laser';
  }
  if (/co2|co₂/.test(name)) {
    return 'co2_laser';
  }
  if (/rf[\s-]*microneedling|radio\s*frequency\s*microneedling/.test(name)) {
    return 'rf_microneedling';
  }
  if (/red\s*light/.test(name) && /microneedling/.test(context)) {
    return 'microneedling_red_light';
  }
  if (/amniotic.*hair|hair.*(?:amniotic|stem\s*cell|restoration)/.test(name)) {
    return 'amniotic_hair_restoration';
  }
  if (/amniotic/.test(name) && /microneedling/.test(name)) {
    return 'microneedling_amniotic_addon';
  }
  if (/stem\s*cell/.test(name)) {
    if (/under[\s-]*eye/.test(name)) return 'whartons_jelly_under_eye';
    if (/hair/.test(name)) return 'amniotic_hair_restoration';
    return 'baby_face_facial';
  }
  if (/microneedling/.test(name)) {
    return 'regular_microneedling';
  }
  if (/ultherapy|lipo[\s-]*hifu|\bhifu\b/.test(name)) {
    return 'ultherapy_hifu';
  }
  if (/pdo|thread/.test(name)) {
    return 'pdo_threads';
  }
  if (/diode|laser\s*hair\s*removal/.test(name)) {
    return 'diode_hair_removal';
  }
  if (/mole\s*removal/.test(name)) {
    return 'mole_removal';
  }
  if (/em\s*slim\s*neo/.test(name)) {
    return 'em_slim_neo';
  }

  return null;
}

export function resolveRecommendationCost(rec: PrimaryRecommendation): string {
  const serviceId = inferServiceId(rec);
  if (!serviceId) {
    return 'Confirm price with the clinic.';
  }

  const entry = BOTOX_OAHU_PRICE_CATALOG[serviceId];
  if (!entry) {
    return 'Confirm price with the clinic.';
  }

  if (entry.areas) {
    const areaKey = normalizeAreaHint(rec.treatmentArea, `${rec.serviceName} ${rec.reasoning} ${rec.expectedOutcome}`);
    if (areaKey !== 'unspecified' && entry.areas[areaKey]) {
      return entry.areas[areaKey]!;
    }
    if (entry.unspecifiedAreaPrice) {
      return entry.unspecifiedAreaPrice;
    }
  }

  return entry.defaultPrice;
}

export interface DailyHabitItem {
  topic: string;
  text: string;
}

export interface DailyHabitsResult {
  habits: DailyHabitItem[];
  limitationNote?: string;
}

const IMAGE_LIMITATION_REGEX =
  /glasses|eyewear|sunglasses|blur|blurred|low lighting|dim lighting|dark lighting|overexposed|shadow|glare|retouch|filtered|smoothing|cartoon|illustration|not enough visual information|partially obscured|obstruction/i;

export function buildDailyHabitsForReport(report: AnalysisReport): DailyHabitsResult {
  const realism = report.facialFindings?.imageRealismAssessment || '';
  const allFindingsText = [
    realism,
    report.facialFindings?.darkCirclesOverview || '',
    report.skinTextureSurfaceIrregularities?.surfaceRoughnessIndex || '',
    report.skinTextureSurfaceIrregularities?.poreVisibility || '',
    report.ageYouthfulness?.assessment || '',
  ].join(' ');

  const hasImageLimitation =
    IMAGE_LIMITATION_REGEX.test(realism) ||
    /glasses|blur|lighting|obscured|filtered|retouch|not enough visual information/i.test(allFindingsText);

  const dryText = `${report.facialFindings?.visibleDehydrationSigns || ''} ${report.skinTextureSurfaceIrregularities?.surfaceRoughnessIndex || ''}`.toLowerCase();
  const looksDryOrFlaky =
    !hasImageLimitation &&
    /(dry|flak|dehydrat|tight|rough)/.test(dryText) &&
    !/^(?:none|no |very smooth)/.test(dryText);

  const oilyOrPoresText = `${report.facialFindings?.visualOiliness || ''} ${report.skinTextureSurfaceIrregularities?.poreVisibility || ''}`.toLowerCase();
  const hasOilyOrPoreCues =
    !hasImageLimitation &&
    /(oily|shine|enlarged|prominent|visible pore|congestion|t-zone)/.test(oilyOrPoresText) &&
    !/^(?:none observed|minimal)/.test(oilyOrPoresText);

  const pigText = `${report.pigmentationIrregularities?.overallPigmentationUniformityScore || ''} ${report.pigmentationIrregularities?.sunspotsLentigines || ''} ${report.pigmentationIrregularities?.melasmaLikePigmentation || ''}`.toLowerCase();
  const hasUnevenTone =
    !hasImageLimitation &&
    /(uneven|spot|lentig|melasma|hyperpigment|discoloration|moderate|significant|freckle)/.test(pigText) &&
    !/none observed/.test(pigText);

  const rednessText = `${report.visibleRednessVascularity?.generalizedErythema || ''} ${report.visibleRednessVascularity?.inflammationIndicatorsVisible || ''}`.toLowerCase();
  const hasRednessCues =
    !hasImageLimitation &&
    /(erythema|flushed|redness|rosacea|capillar|irritat|sensitiv)/.test(rednessText) &&
    !/none observed|no clear/.test(rednessText);

  const darkCircleText = (report.facialFindings?.darkCirclesOverview || '').toLowerCase();
  const hasUnderEyeCues =
    !hasImageLimitation &&
    /(dark circle|puffiness|bag|hollow|tired|shadow)/.test(darkCircleText) &&
    !/none observed|minimal shadowing/.test(darkCircleText);

  const uvDefenseHabit: DailyHabitItem = hasUnevenTone
    ? {
        topic: 'Sun & Pigment Defense',
        text: 'Apply a tinted broad-spectrum SPF 30–50+ with iron oxides every morning, reapply outdoors, and pair with a vitamin C antioxidant serum.',
      }
    : {
        topic: 'Daily UV Protection',
        text: 'Wear broad-spectrum SPF 30–50+ daily—even on cloudy Hawaii days—and add UPF shade or a wide-brim hat during midday sun.',
      };

  const barrierHabit: DailyHabitItem = hasRednessCues
    ? {
        topic: 'Calm Skin Barrier',
        text: 'Cleanse gently with lukewarm water and use a fragrance-free ceramide moisturizer while avoiding harsh physical scrubs or fragranced toners.',
      }
    : looksDryOrFlaky
    ? {
        topic: 'Moisture & Retinoids',
        text: 'Seal hydration with a fragrance-free ceramide cream on damp skin and introduce a gentle evening retinoid 2–3 nights weekly for cell turnover.',
      }
    : hasOilyOrPoreCues
    ? {
        topic: 'Pore & Collagen Care',
        text: 'Use a lightweight non-comedogenic moisturizer by day and a gentle night retinoid or niacinamide serum to refine pores and support collagen.',
      }
    : {
        topic: 'Retinoid & Hydration',
        text: 'Support collagen renewal with a pea-sized evening retinoid balanced by a ceramide barrier moisturizer to keep texture smooth and supple.',
      };

  const sleepHabit: DailyHabitItem = hasUnderEyeCues
    ? {
        topic: 'Sleep & Under-Eye Rest',
        text: 'Aim for 7–8 consistent hours of sleep slightly elevated on a clean pillowcase to ease morning under-eye fluid retention and dullness.',
      }
    : {
        topic: 'Restorative Sleep',
        text: 'Keep a steady 7–8 hour sleep schedule so overnight cellular repair and natural growth-hormone collagen synthesis stay optimal.',
      };

  const nutritionHabit: DailyHabitItem = {
    topic: 'Anti-Glycation Nutrition',
    text: 'Center meals on quality protein (fish, eggs, tofu) and colorful antioxidant produce (papaya, berries, greens) while limiting refined sugars that stiffen collagen.',
  };

  const movementHabit: DailyHabitItem = {
    topic: 'Strength & Circulation',
    text: 'Combine 150 minutes of weekly brisk activity with two strength-training sessions to boost dermal microcirculation and systemic longevity.',
  };

  const vascularHabit: DailyHabitItem = {
    topic: 'Vascular & Smoke Hygiene',
    text: 'Avoid smoking and vaping—which constrict dermal capillaries and deepen perioral lines—and hydrate steadily throughout the day.',
  };

  return {
    habits: [uvDefenseHabit, barrierHabit, nutritionHabit, sleepHabit, movementHabit, vascularHabit],
    limitationNote: hasImageLimitation
      ? 'Image lighting, smoothing, or eyewear limited visibility of some areas, so comprehensive skin-aging habits are provided.'
      : undefined,
  };
}
