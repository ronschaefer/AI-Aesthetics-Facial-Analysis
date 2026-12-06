


import React, { useState, useCallback, useEffect, useRef } from 'react';
import * as faceapi from 'face-api.js';
import html2canvas from 'html2canvas'; 
import { AnalysisReport, TreatmentRecommendationReport, WrinkleAreaDetail, PrimaryRecommendation, OverallSummary, AgeYouthfulness, WrinklesFineLinesDetailed, PigmentationIrregularities, SkinTextureSurfaceIrregularities, VisibleRednessVascularity, FitzpatrickSunSafety, FacialFindings, AdditionalObservations } from './types'; 
import { analyzeFace, getTreatmentRecommendations, fetchLmStudioModels, type AiProvider, type AiProgressUpdate } from './services/geminiService';
import { parseScoreValue, ParsedScore, getScoreHexColor, generateHtmlMiniGauge, generateHtmlWrinkleBarChart, generateHtmlFitzpatrickScale, parseFacialAge, parseLifeExpectancyRemaining, getWrinkleProminenceColorHex } from './utils'; 
import ImageUploader from './components/ImageUploader';
import ReportDisplay from './components/ReportDisplay';
import LoadingSpinner from './components/LoadingSpinner';
import ErrorMessage from './components/ErrorMessage';
import Disclaimer from './components/Disclaimer';
import ImageWithLandmarksCanvas from './components/ImageWithLandmarksCanvas'; 
import TreatmentRecommendationsDisplay from './components/TreatmentRecommendationsDisplay';
import TreatmentTechSpinner from './components/TreatmentTechSpinner';
import AmbientScanBackground from './components/AmbientScanBackground';
import LiveAiFeed, { type LiveAiFeedItem } from './components/LiveAiFeed';

const MODEL_URL = 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights/';

const App: React.FC = () => {
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  
  const [analysisReport, setAnalysisReport] = useState<AnalysisReport | null>(null);
  const [isLoadingAnalysis, setIsLoadingAnalysis] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  
  const [treatmentRecommendations, setTreatmentRecommendations] = useState<TreatmentRecommendationReport | null>(null);
  const [isFetchingRecommendations, setIsFetchingRecommendations] = useState<boolean>(false);
  const [recommendationError, setRecommendationError] = useState<string | null>(null);

  const [showReportSection, setShowReportSection] = useState<boolean>(false);
  const [modelsLoaded, setModelsLoaded] = useState<boolean>(false);
  const [isProcessingImage, setIsProcessingImage] = useState<boolean>(false);

  const [croppedImageElement, setCroppedImageElement] = useState<HTMLImageElement | null>(null);
  const [faceLandmarks, setFaceLandmarks] = useState<faceapi.FaceLandmarks68 | null>(null);
  const [cropBox, setCropBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [landmarkDetector, setLandmarkDetector] = useState<'mediapipe' | 'face-api'>('mediapipe');
  const [aiProvider, setAiProvider] = useState<AiProvider>(() => {
    try {
      return window.localStorage.getItem('botoxOahu_aiProvider') === 'lmstudio' ? 'lmstudio' : 'gemini';
    } catch {
      return 'gemini';
    }
  });
  const [lmStudioUrl, setLmStudioUrl] = useState<string>(() => {
    try {
      return window.localStorage.getItem('botoxOahu_lmStudioUrl') || 'http://127.0.0.1:1234';
    } catch {
      return 'http://127.0.0.1:1234';
    }
  });
  const [lmStudioModel, setLmStudioModel] = useState<string>(() => {
    try {
      return window.localStorage.getItem('botoxOahu_lmStudioModel') || '';
    } catch {
      return '';
    }
  });
  const [lmStudioModels, setLmStudioModels] = useState<string[]>([]);
  const [isTestingLmStudio, setIsTestingLmStudio] = useState<boolean>(false);
  const [lmStudioFeedback, setLmStudioFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [liveFeedItems, setLiveFeedItems] = useState<LiveAiFeedItem[]>([]);
  const feedIdRef = useRef<number>(0);
  const [isAnimatingLandmarks, setIsAnimatingLandmarks] = useState<boolean>(false);
  const [lastAnalyzedImageBase64, setLastAnalyzedImageBase64] = useState<string | null>(null);
  const [isTextCopied, setIsTextCopied] = useState<boolean>(false);
  const [isHtmlCopied, setIsHtmlCopied] = useState<boolean>(false);
  const [isExportingImage, setIsExportingImage] = useState<boolean>(false);
  const [imageExportSuccess, setImageExportSuccess] = useState<boolean>(false);
  const [uploaderKey, setUploaderKey] = useState<number>(0); 

  const cameraFileInputRef = useRef<HTMLInputElement>(null);

  const [scanningAudio, setScanningAudio] = useState<HTMLAudioElement | null>(null);
  const [completionAudio, setCompletionAudio] = useState<HTMLAudioElement | null>(null);
  const [isPlayingScanningSound, setIsPlayingScanningSound] = useState<boolean>(false);
  const [completionSoundPlayedForCurrentReport, setCompletionSoundPlayedForCurrentReport] = useState<boolean>(false);

  const [facialAnalysisCompleted, setFacialAnalysisCompleted] = useState<boolean>(false); 

  const isAnalysisTrulyComplete = 
    !isLoadingAnalysis &&
    !isFetchingRecommendations &&
    !!analysisReport &&
    !!treatmentRecommendations &&
    !analysisError &&
    !recommendationError;


  useEffect(() => {
    const loadModels = async () => {
      try {
        await Promise.all([
          faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        ]);
        setModelsLoaded(true);
      } catch (e) {
        console.error("Error loading face-api models:", e);
        setAnalysisError("Failed to load face detection capabilities. Please refresh the page or check your internet connection.");
      }
    };
    loadModels();

    const scanSoundUrl = 'https://pixabay.com/sound-effects/8-bit-beeping-computer-sounds-90005/'; 
    const scanSound = new Audio(scanSoundUrl);
    scanSound.loop = true;
    setScanningAudio(scanSound);

    const completeSoundUrl = 'https://pixabay.com/sound-effects/notification-alert-9-331720/'; 
    const completeSound = new Audio(completeSoundUrl);
    setCompletionAudio(completeSound);

    return () => {
        scanSound.pause();
        completeSound.pause();
    }
  }, []);

  useEffect(() => {
    if (scanningAudio) {
      if ((isLoadingAnalysis || isFetchingRecommendations) && !isAnalysisTrulyComplete && !isPlayingScanningSound) {
        scanningAudio.play().catch(e => console.warn("Scanning sound auto-play failed:", e));
        setIsPlayingScanningSound(true);
      } else if ((!isLoadingAnalysis && !isFetchingRecommendations) || isAnalysisTrulyComplete) {
        if (isPlayingScanningSound) {
          scanningAudio.pause();
          scanningAudio.currentTime = 0;
          setIsPlayingScanningSound(false);
        }
      }
    }
    return () => {
      if (scanningAudio && isPlayingScanningSound) {
        scanningAudio.pause();
        scanningAudio.currentTime = 0;
        setIsPlayingScanningSound(false);
      }
    };
  }, [isLoadingAnalysis, isFetchingRecommendations, scanningAudio, isPlayingScanningSound, isAnalysisTrulyComplete]);

  useEffect(() => {
    if (completionAudio && isAnalysisTrulyComplete && !analysisError && !recommendationError && !completionSoundPlayedForCurrentReport) {
      if (scanningAudio && isPlayingScanningSound) {
        scanningAudio.pause();
        scanningAudio.currentTime = 0;
        setIsPlayingScanningSound(false);
      }
      completionAudio.play().catch(e => console.warn("Completion sound auto-play failed:", e));
      setCompletionSoundPlayedForCurrentReport(true);
    }
  }, [isAnalysisTrulyComplete, analysisError, recommendationError, completionAudio, scanningAudio, isPlayingScanningSound, completionSoundPlayedForCurrentReport]);


  const resetAllStateForNewImage = () => {
    setAnalysisError(null);
    setRecommendationError(null);
    setAnalysisReport(null);
    setTreatmentRecommendations(null);
    setLiveFeedItems([]);
    setShowReportSection(false);
    setImageBase64(null);
    setCroppedImageElement(null); 
    setFaceLandmarks(null); 
    setCropBox(null); 
    setIsAnimatingLandmarks(false); 
    setLastAnalyzedImageBase64(null);
    setIsTextCopied(false);
    setIsHtmlCopied(false);
    setImageExportSuccess(false);
    setIsExportingImage(false);
    setCompletionSoundPlayedForCurrentReport(false); 
    setFacialAnalysisCompleted(false); 
  };

  const processImageDataUrl = useCallback(async (imageDataUrl: string, sourceName: string) => {
    if (!modelsLoaded) {
      setAnalysisError("Face detection models are still loading. Please wait a moment and try again.");
      setIsProcessingImage(false);
      return;
    }
    setIsProcessingImage(true);

    const image = new Image(); 
    image.onload = async () => {
      try {
        const detections = await faceapi.detectAllFaces(image, new faceapi.SsdMobilenetv1Options()).withFaceLandmarks();
        if (!detections || detections.length === 0) {
          setAnalysisError("No face detected in the image. Please provide a clear, frontal face photo.");
          const originalImg = new Image();
          originalImg.onload = () => setCroppedImageElement(originalImg);
          originalImg.src = imageDataUrl;
          setImageBase64(null); 
          setFaceLandmarks(null); 
          setCropBox(null); 
          return;
        }

        const largestDetection = detections.sort((a, b) => b.detection.box.area - a.detection.box.area)[0];
        setFaceLandmarks(largestDetection.landmarks); 

        const box = largestDetection.detection.box;
        const faceCanvas = document.createElement('canvas');
        const PADDING_PERCENT = 0.20;
        const padX = box.width * PADDING_PERCENT;
        const padY = box.height * PADDING_PERCENT;
        let cropX = box.x - padX, cropY = box.y - padY, cropWidth = box.width + 2 * padX, cropHeight = box.height + 2 * padY;

        if (cropX < 0) { cropWidth += cropX; cropX = 0; }
        if (cropY < 0) { cropHeight += cropY; cropY = 0; }
        if (cropX + cropWidth > image.width) cropWidth = image.width - cropX;
        if (cropY + cropHeight > image.height) cropHeight = image.height - cropY;
        
        cropWidth = Math.max(1, Math.round(cropWidth));
        cropHeight = Math.max(1, Math.round(cropHeight));
        cropX = Math.round(cropX);
        cropY = Math.round(cropY);

        faceCanvas.width = cropWidth; faceCanvas.height = cropHeight;
        const ctx = faceCanvas.getContext('2d');
        if (!ctx) {
          setAnalysisError("Could not create canvas context for cropping.");
          const errorImg = new Image(); errorImg.onload = () => setCroppedImageElement(errorImg); errorImg.src = imageDataUrl;
          setImageBase64(null); setFaceLandmarks(null); setCropBox(null);
          return;
        }
        ctx.drawImage(image, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
        const croppedImageDataUrl = faceCanvas.toDataURL('image/jpeg', 0.92);
        setCropBox({ x: cropX, y: cropY, width: cropWidth, height: cropHeight }); 

        const croppedImg = new Image();
        croppedImg.onload = () => {
          setCroppedImageElement(croppedImg); 
          setAnalysisError(null); 
        };
        croppedImg.src = croppedImageDataUrl;

        // Resize AI payload cleanly (max 1024px) to speed up analysis and avoid large-upload timeouts
        const maxAiDim = 1024;
        const aiScale = Math.min(1, maxAiDim / Math.max(cropWidth, cropHeight));
        const aiCanvas = document.createElement('canvas');
        aiCanvas.width = Math.max(1, Math.round(cropWidth * aiScale));
        aiCanvas.height = Math.max(1, Math.round(cropHeight * aiScale));
        const aiCtx = aiCanvas.getContext('2d');
        if (aiCtx) {
          aiCtx.drawImage(faceCanvas, 0, 0, aiCanvas.width, aiCanvas.height);
          setImageBase64(aiCanvas.toDataURL('image/jpeg', 0.86).split(',')[1]);
        } else {
          setImageBase64(croppedImageDataUrl.split(',')[1]);
        }
      } catch (err) {
        console.error("Error processing image for face detection:", err);
        setAnalysisError("An error occurred while processing the image for face detection.");
        const errorImg = new Image(); errorImg.onload = () => setCroppedImageElement(errorImg); errorImg.src = imageDataUrl;
        setImageBase64(null); setFaceLandmarks(null); setCropBox(null);
      } finally {
        setIsProcessingImage(false);
      }
    };
    image.onerror = () => {
      setAnalysisError("Failed to load image for processing.");
      setIsProcessingImage(false); setImageBase64(null); setCroppedImageElement(null); setFaceLandmarks(null); setCropBox(null); 
    };
    image.src = imageDataUrl;
  }, [modelsLoaded]);


  const handleImageUpload = useCallback((file: File | null) => {
    resetAllStateForNewImage();
    if (!file) { return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      const originalImageDataUrl = e.target?.result as string;
      processImageDataUrl(originalImageDataUrl, file.name);
    };
    reader.onerror = () => {
      setAnalysisError("Failed to read image file.");
      setIsProcessingImage(false); 
    };
    reader.readAsDataURL(file);
  }, [processImageDataUrl]);

  const handleTakePhotoClick = () => {
    resetAllStateForNewImage();
    cameraFileInputRef.current?.click();
  };

  const handleCameraFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const originalImageDataUrl = e.target?.result as string;
            processImageDataUrl(originalImageDataUrl, "Captured Photo");
        };
        reader.onerror = () => {
            setAnalysisError("Failed to read captured image.");
            setIsProcessingImage(false);
        };
        reader.readAsDataURL(file);
    }
    if(event.target) event.target.value = ""; 
  };


  const handleAnalyze = useCallback(async () => {
    if (!imageBase64) {
      setAnalysisError("Please upload and process an image first.");
      return;
    }
    
    setAnalysisError(null);
    setRecommendationError(null);
    setAnalysisReport(null); 
    setTreatmentRecommendations(null); 
    setIsTextCopied(false);
    setIsHtmlCopied(false);
    setImageExportSuccess(false);
    setIsExportingImage(false);
    setCompletionSoundPlayedForCurrentReport(false); 
    setFacialAnalysisCompleted(false); 
    setLiveFeedItems([]);

    const pushFeedItem = (update: AiProgressUpdate) => {
      feedIdRef.current += 1;
      const nextItem: LiveAiFeedItem = {
        id: feedIdRef.current,
        label: update.label,
        text: update.text,
        isSnippet: update.isSnippet,
      };
      setLiveFeedItems((prev) => [...prev.slice(-40), nextItem]);
    };

    setIsAnimatingLandmarks(false); 
    await new Promise(resolve => requestAnimationFrame(resolve)); 
    setIsAnimatingLandmarks(true); 
    
    setIsLoadingAnalysis(true);
    setShowReportSection(true); 

    const providerConfig =
      aiProvider === 'lmstudio'
        ? { aiProvider, lmStudioUrl: lmStudioUrl.trim() || 'http://127.0.0.1:1234', lmStudioModel: lmStudioModel.trim() || undefined }
        : { aiProvider: 'gemini' as const };

    try {
      const report = await analyzeFace(imageBase64, providerConfig, pushFeedItem);
      setAnalysisReport(report);
      setLastAnalyzedImageBase64(imageBase64); 
      setIsLoadingAnalysis(false); 

      setIsFetchingRecommendations(true);
      setRecommendationError(null);
      try {
        const recs = await getTreatmentRecommendations(report, providerConfig, pushFeedItem);
        setTreatmentRecommendations(recs);
      } catch (err) {
        if (err instanceof Error) setRecommendationError(err.message);
        else setRecommendationError("An unknown error occurred while fetching recommendations.");
        setTreatmentRecommendations(null);
      } finally {
        setIsFetchingRecommendations(false);
        setFacialAnalysisCompleted(true);
        setIsAnimatingLandmarks(false);
      }

    } catch (err) {
      if (err instanceof Error) setAnalysisError(err.message);
      else setAnalysisError("An unknown error occurred during analysis.");
      setAnalysisReport(null); 
      setIsAnimatingLandmarks(false);
      setFacialAnalysisCompleted(true); 
      setIsLoadingAnalysis(false);
      setIsFetchingRecommendations(false); 
    }
  }, [imageBase64, aiProvider, lmStudioUrl, lmStudioModel]); 

  const generateTextBar = (parsedScore: ParsedScore, barLength: number = 10): string => {
    if (parsedScore.max === 0) return `[${'-'.repeat(barLength)}]`;
    const percentage = (parsedScore.value / parsedScore.max) * 100;
    const filledLength = Math.round((percentage / 100) * barLength);
    const emptyLength = barLength - filledLength;
    return `[${'|'.repeat(filledLength)}${'-'.repeat(emptyLength)}]`;
  };
  
  const neutralAbsentOrUncertainPhrases = ["none observed", "unremarkable", "n/a", "not detected", "no significant findings", "not enough visual information"];
  const shouldDisplayFindingForText = (value: string | undefined | null): boolean => {
    if (!value) return false;
    const lowerValue = value.toLowerCase();
    if (lowerValue === 'n/a') return false;
    return !neutralAbsentOrUncertainPhrases.some(phrase => lowerValue.includes(phrase));
  };

  const formatSpeculativeDeductionKeyForText = (key: string): string => {
    if (key === 'estimatedLifeExpectancy') return "Longevity";
    if (key === 'genderPresentationVisualScale') return "Gender";
    return key
      .replace(/([A-Z])/g, ' $1') 
      .replace(/^./, str => str.toUpperCase()) 
      .replace(/Visual Cues$/, '(Visual Cues)') 
      .replace(/Visual$/, '(Visual)')
      .replace(/Certainty Score$/, 'Certainty')
      .trim();
  };

  const formatPlainReport = (
    report: AnalysisReport, 
    recommendations: TreatmentRecommendationReport | null 
  ): string => {
    let output = "**Botox Oahu AI Facial Analysis & Recommendations**\n\n";
    output += "**== FACIAL ANALYSIS DASHBOARD ==**\n\n";

    const { 
        overallSummary, ageYouthfulness, wrinklesFineLines, 
        pigmentationIrregularities, skinTextureSurfaceIrregularities, 
        visibleRednessVascularity, fitzpatrickSunSafety,
        facialFindings, additionalObservations
    } = report;

    const formatScoreLine = (title: string, scoreString: string | undefined | null, defaultMax: number, scoreHint: string, barLength: number = 10) => {
        const parsed = parseScoreValue(scoreString, 0, defaultMax, scoreHint);
        const bar = generateTextBar(parsed, barLength);
        const percentage = parsed.max === 0 ? 0 : Math.round((parsed.value / parsed.max) * 100);
        return `${title}: ${bar} ${percentage}% (${parsed.value.toFixed(1)}/${parsed.max}) - ${parsed.label} (${parsed.isHigherBetter ? "Higher" : "Lower"} is better)\n`;
    };
    
    const formatTextLine = (label: string, value: string | string[] | undefined | null, defaultValue: string = 'N/A', alwaysShow: boolean = false) => {
        let displayValue = defaultValue;
        let shouldShow = alwaysShow;

        if (Array.isArray(value)) {
            const filteredArray = value.filter(v => v && !neutralAbsentOrUncertainPhrases.some(phrase => v.toLowerCase().includes(phrase)));
            if (filteredArray.length > 0) {
                 displayValue = filteredArray.join(', ');
                 shouldShow = true;
            } else if (alwaysShow) {
                displayValue = defaultValue; 
            } else {
                return ""; 
            }
        } else if (value) {
            if (alwaysShow || shouldDisplayFindingForText(value)) {
                displayValue = value;
                shouldShow = true;
            } else {
                 return ""; 
            }
        } else if (alwaysShow) {
            shouldShow = true; 
        } else {
            return ""; 
        }
        
        return shouldShow ? `${label}: ${displayValue}\n` : "";
    };

    if (overallSummary) {
        output += "**Overall Summary**\n";
        output += formatScoreLine("AI Aesthetics Score", overallSummary.AIAestheticsScore, 100, "AI Aesthetics Score");
        output += formatTextLine("Estimated Facial Age", overallSummary.estimatedFacialAge, 'N/A', true);
        output += formatTextLine("Key Strengths", overallSummary.keyStrengths, 'None noted');
        output += formatTextLine("Primary Areas for Improvement", overallSummary.primaryAreasForVisualImprovement, 'None specifically highlighted');
        if (overallSummary.uniqueStrengthsAndEnduringQualities && overallSummary.uniqueStrengthsAndEnduringQualities.length > 0 && !(overallSummary.uniqueStrengthsAndEnduringQualities.length === 1 && (overallSummary.uniqueStrengthsAndEnduringQualities[0]||"").toLowerCase().includes("none observed"))) {
            output += "Unique Strengths & Enduring Qualities:\n";
            overallSummary.uniqueStrengthsAndEnduringQualities.forEach(item => {
              output += `  - ${item}\n`;
            });
        } else {
           output += formatTextLine("Unique Strengths & Enduring Qualities", null, 'Not specified');
        }
        output += "\n";
    }

    if (facialFindings) { 
        output += "**Facial Findings**\n"; 
        output += formatTextLine("Eye Color", facialFindings.eyeColor, 'N/A', true);
        output += formatTextLine("Eye Color Rarity", facialFindings.eyeColorPopulationPercentage, 'N/A', true);
        output += formatTextLine("Hair Color", facialFindings.hairColor, 'N/A', true);
        output += formatTextLine("Hair Color Rarity", facialFindings.hairColorPopulationPercentage, 'N/A', true);
        output += formatTextLine("General Face Shape", facialFindings.generalFaceShape, 'N/A', true);
        output += formatTextLine("Image Realism", facialFindings.imageRealismAssessment);
        output += formatTextLine("Facial Hair", facialFindings.facialHair);
        output += formatTextLine("Hairline/Baldness", facialFindings.hairlineRecessionBaldness);
        output += formatTextLine("Scars Overview", facialFindings.visibleScarsOverview);
        output += formatTextLine("Moles Overview", facialFindings.visibleMolesOverview);
        output += formatTextLine("Bruises", facialFindings.visibleBruises);
        output += formatTextLine("Dark Circles", facialFindings.darkCirclesOverview);
        output += formatTextLine("Acne Presence & Type", facialFindings.acnePresenceAndType);
        output += formatTextLine("Acne Severity & Count", facialFindings.acneSeverityCount);
        output += formatTextLine("Rosacea-like Patterns", facialFindings.rosaceaLikePatterns);
        output += formatTextLine("Visible Dehydration Signs", facialFindings.visibleDehydrationSigns);
        output += formatTextLine("Visual Oiliness", facialFindings.visualOiliness);
        output += "\n";
    }

    if (ageYouthfulness) {
        output += "**Youthfulness**\n";
        output += formatTextLine("Visual Age Estimate", ageYouthfulness.estimatedFacialAgeVisual, 'N/A', true);
        output += formatScoreLine("Youthfulness Index", ageYouthfulness.visualYouthfulnessIndex, 100, "Visual Youthfulness Index");
        output += formatScoreLine("Luminosity/Radiance", ageYouthfulness.skinLuminosityRadiance, 5, "Skin Luminosity/Radiance");
        output += formatTextLine("Assessment", ageYouthfulness.assessment, 'Not specified');
        output += "\n";
    }
    
    if (wrinklesFineLines) {
        output += "**Wrinkles & Lines**\n";
        output += formatScoreLine("Overall Prominence", wrinklesFineLines.overallWrinkleProminenceIndex, 5, "Overall Wrinkle Prominence Index");
        output += formatScoreLine("Visible Skin Firmness", wrinklesFineLines.visibleSkinLaxityScore, 100, "Visible Skin Firmness Score");
        output += "Wrinkle Areas:\n";
        const formatWrinkleDetail = (name: string, detail?: WrinkleAreaDetail) => {
            const parsed = parseScoreValue(detail?.prominence, 0, 5, `${name} Prominence`);
            output += `  - ${name}: ${parsed.originalString || 'N/A'}\n`;
        };
        formatWrinkleDetail("Forehead Lines", wrinklesFineLines.foreheadLines);
        formatWrinkleDetail("Glabellar Lines", wrinklesFineLines.glabellarLines);
        formatWrinkleDetail("Crow's Feet", wrinklesFineLines.crowsFeet);
        formatWrinkleDetail("Nasolabial Folds", wrinklesFineLines.nasolabialFolds);
        formatWrinkleDetail("Perioral Lines", wrinklesFineLines.perioralLines);
        output += "\n";
    }

    if (pigmentationIrregularities) {
        output += "**Pigmentation**\n";
        output += formatScoreLine("Uniformity Score", pigmentationIrregularities.overallPigmentationUniformityScore, 100, "Overall Pigmentation Uniformity Score");
        output += formatScoreLine("Discoloration Severity", pigmentationIrregularities.visibleDiscolorationSeverityIndex, 5, "Visible Discoloration Severity Index");
        output += formatTextLine("Sunspots", pigmentationIrregularities.sunspotsLentigines);
        output += formatTextLine("Melasma-like", pigmentationIrregularities.melasmaLikePigmentation);
        output += formatTextLine("PIH", pigmentationIrregularities.postInflammatoryHyperpigmentation);
        output += formatTextLine("Freckles", pigmentationIrregularities.freckles);
        output += "\n";
    }

    if (skinTextureSurfaceIrregularities) {
        output += "**Skin Texture**\n";
        output += formatScoreLine("Smoothness Score", skinTextureSurfaceIrregularities.overallSkinTextureSmoothnessScore, 100, "Overall Skin Texture Smoothness Score");
        output += formatScoreLine("Roughness Index", skinTextureSurfaceIrregularities.surfaceRoughnessIndex, 100, "Surface Roughness Index");
        output += formatTextLine("Pore Visibility", skinTextureSurfaceIrregularities.poreVisibility);
        output += formatTextLine("Acne Scars", skinTextureSurfaceIrregularities.visibleScars?.acneScars);
        output += formatTextLine("Surgical/Traumatic Scars", skinTextureSurfaceIrregularities.visibleScars?.surgicalTraumaticScars);
        output += "\n";
    }

    if (visibleRednessVascularity) {
        output += "**Redness & Vascularity**\n";
        output += formatScoreLine("Overall Redness", visibleRednessVascularity.overallVisibleRednessIndex, 5, "Overall Visible Redness Index");
        output += formatTextLine("Generalized Erythema", visibleRednessVascularity.generalizedErythema);
        output += formatTextLine("Visible Capillaries", visibleRednessVascularity.visibleCapillariesTelangiectasias);
        output += formatTextLine("Inflammation Indicators", visibleRednessVascularity.inflammationIndicatorsVisible);
        output += "\n";
    }

    if (fitzpatrickSunSafety) {
        output += "**Fitzpatrick & Sun Safety**\n";
        output += formatTextLine("Estimated Fitzpatrick Type", fitzpatrickSunSafety.estimatedFitzpatrickType, 'N/A', true);
        output += formatTextLine("Skin Color Observations", fitzpatrickSunSafety.skinColorObservations, 'N/A', true);
        output += formatScoreLine("Photoaging Level", fitzpatrickSunSafety.observedPhotoagingLevel, 4, "Photoaging Level");
        output += formatScoreLine("Sunburn Likelihood Score", fitzpatrickSunSafety.sunburnLikelihoodScore, 5, "Sunburn Likelihood Score");
        output += formatTextLine("Sun Protection Advice", fitzpatrickSunSafety.sunProtectionAdvice, 'Not specified');
        output += formatTextLine("Recommended SPF", fitzpatrickSunSafety.recommendedSPF, 'N/A', true);
        output += formatTextLine("Est. Time to Burn (Hawaii Noon)", fitzpatrickSunSafety.estimatedTimeToBurnHawaiiNoon, 'Not specified');
        output += "\n";
    }
    
    if (additionalObservations) {
        output += "**Speculative Deductions (Longevity & High Certainty Observations)**\n";
        let hasDisplayedItems = false;
        const handledKeys = new Set<string>();
        const parsedFacialAgeNum = overallSummary?.estimatedFacialAge ? parseFacialAge(overallSummary.estimatedFacialAge) : null;

        const outputDeduction = (itemKey: string, itemValue: string | undefined | null, itemCertValue: string | undefined | null) => {
            if (shouldDisplayFindingForText(itemValue)) {
                output += formatTextLine(formatSpeculativeDeductionKeyForText(itemKey), itemValue);
                if (itemKey === 'estimatedLifeExpectancy' && parsedFacialAgeNum !== null) {
                    output += `  Facial Age: ${parsedFacialAgeNum.toFixed(0)} Years\n`;
                }
                if (itemCertValue && shouldDisplayFindingForText(itemCertValue)) {
                    const certData = parseScoreValue(itemCertValue, 0, 100, "Certainty");
                    output += `  Certainty: ${generateTextBar(certData)} ${Math.round((certData.value / certData.max) * 100)}%\n`;
                }
                hasDisplayedItems = true;
                handledKeys.add(itemKey);
                if (itemCertValue) handledKeys.add(itemKey + 'CertaintyScore');
            }
        };
        
        if (additionalObservations.estimatedLifeExpectancy) {
           outputDeduction('estimatedLifeExpectancy', additionalObservations.estimatedLifeExpectancy, additionalObservations.estimatedLifeExpectancyCertaintyScore);
        }

        if (additionalObservations.genderPresentationVisualScale && additionalObservations.genderPresentationVisualScaleCertaintyScore) {
            const certScore = parseScoreValue(additionalObservations.genderPresentationVisualScaleCertaintyScore, 0, 100, "Certainty");
            if (certScore.value > 25) {
                outputDeduction('genderPresentationVisualScale', additionalObservations.genderPresentationVisualScale, additionalObservations.genderPresentationVisualScaleCertaintyScore);
            }
        }
        
        for (const key in additionalObservations) {
            if (handledKeys.has(key) || key.endsWith('CertaintyScore')) {
                continue;
            }
            
            const value = additionalObservations[key as keyof AdditionalObservations];
            const certaintyKey = `${key}CertaintyScore` as keyof AdditionalObservations;
            const certaintyValue = additionalObservations[certaintyKey];

            if (certaintyValue) {
                const certScore = parseScoreValue(certaintyValue, 0, 100, "Certainty");
                if (certScore.value > 25) {
                    outputDeduction(key, value, certaintyValue);
                }
            } else if (shouldDisplayFindingForText(value)) { 
                outputDeduction(key, value, undefined);
            }
        }

        if (!hasDisplayedItems) {
            output += "No specific speculative deductions noted with sufficient certainty.\n";
        }
        output += "\n";
    }


    if (recommendations) {
        output += "**== TREATMENT RECOMMENDATIONS ==**\n\n";
        if (recommendations.treatmentRecommendationReport) {
            const { primaryRecommendations: recs, overallStrategy, importantConsiderations } = recommendations.treatmentRecommendationReport;

            if (recs && recs.length > 0) {
                output += "**Primary Recommendations**\n";
                recs.forEach((rec: PrimaryRecommendation, index: number) => {
                    output += `${index + 1}. Service: ${rec.serviceName}\n`;
                    output += `   - Reasoning: ${rec.reasoning}\n`;
                    output += `   - Outcome: ${rec.expectedOutcome}\n\n`;
                });
            }
            if (overallStrategy) {
                output += "**Overall Suggested Approach**\n";
                output += `${overallStrategy}\n\n`;
            }
            if (importantConsiderations) {
                output += "**Important Considerations**\n";
                output += `${importantConsiderations}\n`;
            }
        } else if (recommendations.error) {
          output += `Error generating recommendations: ${recommendations.error}\n`;
        } else {
          output += "No treatment recommendations generated or available to include in this text report.\n";
        }
    } else {
        output += "Treatment recommendations were not available to include in this report.\n";
    }
    return output;
  };

  const handleCopyTextReport = async () => {
    if (!analysisReport) {
      console.error("Cannot copy text report: Analysis report missing.");
      return;
    }
    const plainTextReport = formatPlainReport(analysisReport, treatmentRecommendations);

    try {
      await navigator.clipboard.writeText(plainTextReport);
      setIsTextCopied(true);
      setTimeout(() => setIsTextCopied(false), 2500);
    } catch (err) {
      console.error('Failed to copy text report to clipboard: ', err);
      alert('Failed to copy text report. You may need to enable clipboard permissions for this site or copy manually.');
    }
  };
  
  const generateSvgGaugeHtml = (
    title: string, 
    score: ParsedScore, 
    size: number = 100, 
    strokeWidth: number = 8
  ): string => {
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (score.value / (score.max === 0 ? 1 : score.max)) * circumference;
    const percentage = Math.round((score.value / (score.max === 0 ? 1 : score.max)) * 100);
    const colorHex = getScoreHexColor(score);
    const percentageTextColor = '#00f5d4'; 
  
    return `
      <div style="display: flex; flex-direction: column; align-items: center; text-align: center; margin-bottom: 1rem;">
        ${title ? `<h4 style="font-size: 0.875rem; font-weight: 600; color: #94a3b8; margin-bottom: 0.25rem; font-family: 'Rajdhani', sans-serif; text-transform: uppercase;">${title}</h4>` : ''}
        <div style="position: relative; width: ${size}px; height: ${size}px;">
          <svg style="width: 100%; height: 100%;" viewBox="0 0 ${size} ${size}">
            <circle
              stroke="#334155"
              stroke-width="${strokeWidth}"
              fill="transparent"
              r="${radius}"
              cx="${size / 2}"
              cy="${size / 2}"
            />
            <circle
              stroke="${colorHex}"
              stroke-width="${strokeWidth}"
              stroke-dasharray="${circumference}"
              stroke-dashoffset="${offset}"
              stroke-linecap="round"
              fill="transparent"
              r="${radius}"
              cx="${size / 2}"
              cy="${size / 2}"
              transform="rotate(-90 ${size / 2} ${size / 2})"
            />
            <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" style="font-size: ${size > 120 ? '1.5rem':'1.25rem'}; font-weight: bold; font-family: 'Orbitron', sans-serif; fill: ${percentageTextColor};">
              ${percentage}%
            </text>
            ${score.max !== 100 && score.max !== 0 ? `<text x="50%" y="65%" dominant-baseline="middle" text-anchor="middle" style="font-size: ${size > 120 ? '0.875rem':'0.75rem'}; fill: ${percentageTextColor}; font-family: 'Orbitron', sans-serif;">${score.value.toFixed(1)}/${score.max}</text>` : ''}
          </svg>
        </div>
        <span style="margin-top: 0.5rem; font-size: 0.75rem; color: #94a3b8; font-weight: 500; text-transform: capitalize;">
          ${score.label}
        </span>
        <span style="font-size: 0.65rem; color: #94a3b8; opacity: 0.8; margin-top: 0.125rem;">
          (${score.isHigherBetter ? "Higher" : "Lower"} is better)
        </span>
      </div>
    `;
  };
  
  const coreFindingAlwaysDisplayHtml = (value: string | undefined | null): boolean => {
      return !!value && value.toLowerCase() !== 'n/a';
  };

  const getHexColorForAttribute = (value: string | undefined | null): string => {
    if (!value) return '#ff69b4'; 
    const lowerValue = value.toLowerCase();
    if (lowerValue.includes('blue')) return '#60a5fa'; 
    if (lowerValue.includes('brown')) return '#d97706'; 
    if (lowerValue.includes('blonde')) return '#facc15'; 
    if (lowerValue.includes('red')) return '#ef4444'; 
    if (lowerValue.includes('black')) return '#cbd5e1'; 
    if (lowerValue.includes('hazel')) return '#84cc16'; 
    if (lowerValue.includes('green')) return '#22c55e'; 
    if (lowerValue.includes('gray') || lowerValue.includes('grey')) return '#94a3b8'; 
    return '#ff69b4'; 
  };

  const formatSpeculativeDeductionKeyForHtml = (key: string): string => {
    if (key === 'estimatedLifeExpectancy') return "Longevity";
    if (key === 'genderPresentationVisualScale') return "Gender";
    return key
      .replace(/([A-Z])/g, ' $1') 
      .replace(/^./, (str) => str.toUpperCase()) 
      .replace(/Visual Cues$/, '(Visual Cues)') 
      .replace(/Visual$/, '(Visual)')
      .replace(/Certainty Score$/, 'Certainty')
      .trim();
  };

  const formatRichHtmlReport = (report: AnalysisReport): string => {
    const {
      overallSummary, ageYouthfulness, wrinklesFineLines,
      pigmentationIrregularities, skinTextureSurfaceIrregularities,
      visibleRednessVascularity, fitzpatrickSunSafety,
      facialFindings, additionalObservations
    } = report;
  
    const aiScore = parseScoreValue(overallSummary?.AIAestheticsScore, 0, 100, "AI Aesthetics Score");
  
    const panelStyle = `background-color: rgba(15, 23, 42, 0.75); border: 1px solid #334155; border-radius: 0.5rem; padding: 1.25rem; margin-bottom: 1rem; box-shadow: 0 0 20px rgba(var(--shadow-rgb, 0, 245, 212), 0.1); backdrop-filter: blur(5px);`;
    const panelTitleStyleBase = `font-family: 'Orbitron', sans-serif; font-size: 1.125rem; font-weight: 600; margin-bottom: 1rem; border-bottom: 1px solid; padding-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 0.05em; display: flex; align-items: center;`;
    
    const textStyle = `color: #cbd5e1; font-size: 0.875rem;`;
    const smallTextStyle = `color: #94a3b8; font-size: 0.75rem;`;
    const infoCardItemStyle = `padding: 0.25rem 0;`; 
    const infoCardTitleStyle = `font-size: 0.75rem; font-weight: 600; color: #94a3b8; margin-bottom: 0; text-transform: uppercase; letter-spacing: 0.05em;`; 
    const infoCardValueStyleBase = `font-size: 0.875rem; font-weight: bold; font-family: 'Orbitron', sans-serif; margin: 0;`; 
    const infoCardSubTextStyle = `font-size: 0.65rem; color: #94a3b8; margin-top: 0.1rem;`;

    const formatPanelTitleHtml = (title: string, iconSvg?: string, titleColorHex: string = '#00f5d4') => {
        return `<h3 style="${panelTitleStyleBase} color: ${titleColorHex}; border-color: ${titleColorHex};">
            ${iconSvg ? `<span style="margin-right: 0.5rem; display: inline-block; width: 1.25em; height: 1.25em;">${iconSvg}</span>` : ''}
            ${title}
        </h3>`;
    };

    let html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>AI Facial Analysis Report</title>
        <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;700&family=Rajdhani:wght@300;400;500;600;700&display=swap" rel="stylesheet">
        <style>
          body { font-family: 'Rajdhani', sans-serif; background-color: #0f172a; color: #cbd5e1; margin: 0; padding: 20px; }
          .report-container { max-width: 800px; margin: auto; }
          .grid { display: grid; gap: 1rem; }
          .grid-cols-1 { grid-template-columns: repeat(1, minmax(0, 1fr)); }
          .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          @media (min-width: 640px) { .sm-grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr));} .sm-grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr));} }
          @media (min-width: 768px) { .md-grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); } .md-grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
          @media (min-width: 1024px) { .lg-grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
          .info-card-html { padding: 0.25rem 0; text-align: left; } 
          ul { list-style-position: inside; padding-left: 0; }
          .speculative-item { display: flex; flex-direction: column; padding: 0.3rem 0.1rem; border-bottom: 1px solid rgba(51, 65, 85, 0.5); }
          .speculative-item-content { display: flex; justify-content: space-between; align-items: flex-start; }
          .speculative-item:last-child { border-bottom: none; }
          .speculative-label { font-size: 0.7rem; font-weight: 600; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; }
          .speculative-value { font-size: 0.8rem; color: #cbd5e1; margin-top: 0.1rem; }
          .facial-age-text { font-size: 0.75rem; color: #94a3b8; margin-top: 0.1rem; }
        </style>
      </head>
      <body>
        <div class="report-container">
    `;
  
    if (overallSummary) {
      html += `
        <div style="${panelStyle} --shadow-rgb: 0, 245, 212; display: flex; flex-direction: column; align-items: center; @media (min-width: 640px) { flex-direction: row; justify-content: space-around; }">
          ${generateSvgGaugeHtml("AI Aesthetics Score", aiScore, 160, 14)}
          <div style="text-align: center; @media (min-width: 640px) { text-align: left; } padding-top: 0.5rem; padding-bottom: 0.5rem; display: flex; flex-direction: column; gap: 0.5rem;">
            <div class="info-card-html">
                <h4 style="${infoCardTitleStyle} font-size:0.875rem;">Estimated Facial Age</h4>
                <p style="${infoCardValueStyleBase} color: #00f5d4; font-size:1.125rem;">${overallSummary.estimatedFacialAge || 'N/A'}</p>
            </div>
            ${overallSummary.keyStrengths && overallSummary.keyStrengths.length > 0 && !(overallSummary.keyStrengths.length === 1 && (overallSummary.keyStrengths[0]||"").toLowerCase().includes("none observed")) ? `
              <div>
                <h4 style="font-size: 0.875rem; font-weight: 600; color: #94a3b8; margin-top: 0.5rem; text-transform: uppercase;">Key Strengths:</h4>
                <ul style="${smallTextStyle} padding-left: 1rem; list-style-type: disc;">
                  ${overallSummary.keyStrengths.slice(0,3).map(item => `<li>${item}</li>`).join('')}
                </ul>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }
  
    html += `<div class="grid md-grid-cols-2 lg-grid-cols-3">`;
    
    const createFindingHtml = (title: string, value: string | undefined | null, defaultAccentColor: string, subText?: string | undefined | null, specificValueColor?: string) => {
        const valueColor = specificValueColor || defaultAccentColor;
        return `
            <div class="info-card-html" style="padding: 0.1rem 0 !important;">
                <h4 style="${infoCardTitleStyle} font-size: 0.65rem;">${title}</h4>
                <p style="${infoCardValueStyleBase} color: ${valueColor}; font-size: 0.8rem;">${value || 'N/A'}</p>
                ${subText ? `<p style="${infoCardSubTextStyle} font-size: 0.6rem;">${subText}</p>` : ''}
            </div>
        `;
    };

    if (facialFindings) {
      html += `<div style="${panelStyle} --shadow-rgb: 0, 245, 212; grid-column: span 1 / span 1; @media (min-width: 768px) { grid-column: span 2 / span 2; } @media (min-width: 1024px) { grid-column: span 3 / span 3; }">
        ${formatPanelTitleHtml("Facial Findings")}
        <div style="display: grid; grid-template-columns: repeat(1, 1fr); gap: 0.5rem; @media (min-width: 640px) { grid-template-columns: repeat(2, 1fr); } @media (min-width: 1024px) { grid-template-columns: repeat(3, 1fr); }">
            ${coreFindingAlwaysDisplayHtml(facialFindings.eyeColor) ? createFindingHtml("Eye Color", facialFindings.eyeColor, '#ff69b4', facialFindings.eyeColorPopulationPercentage, getHexColorForAttribute(facialFindings.eyeColor)) : ''}
            ${coreFindingAlwaysDisplayHtml(facialFindings.hairColor) ? createFindingHtml("Hair Color", facialFindings.hairColor, '#ff8c00', facialFindings.hairColorPopulationPercentage, getHexColorForAttribute(facialFindings.hairColor)) : ''}
            ${coreFindingAlwaysDisplayHtml(facialFindings.generalFaceShape) ? createFindingHtml("General Face Shape", facialFindings.generalFaceShape, '#32cd32') : ''}
            ${shouldDisplayFindingForText(facialFindings.imageRealismAssessment) ? createFindingHtml("Image Realism", facialFindings.imageRealismAssessment, '#a855f7') : ''}
            ${shouldDisplayFindingForText(facialFindings.facialHair) ? createFindingHtml("Facial Hair", facialFindings.facialHair, '#60a5fa') : ''}
            ${shouldDisplayFindingForText(facialFindings.hairlineRecessionBaldness) ? createFindingHtml("Hairline/Baldness", facialFindings.hairlineRecessionBaldness, '#a855f7') : ''}
            ${shouldDisplayFindingForText(facialFindings.visibleScarsOverview) ? createFindingHtml("Scars Overview", facialFindings.visibleScarsOverview, '#ef4444') : ''}
            ${shouldDisplayFindingForText(facialFindings.visibleMolesOverview) ? createFindingHtml("Moles Overview", facialFindings.visibleMolesOverview, '#d97706') : ''}
            ${shouldDisplayFindingForText(facialFindings.visibleBruises) ? createFindingHtml("Bruises", facialFindings.visibleBruises, '#8b5cf6') : ''}
            ${shouldDisplayFindingForText(facialFindings.darkCirclesOverview) ? createFindingHtml("Dark Circles", facialFindings.darkCirclesOverview, '#64748b') : ''}
            ${shouldDisplayFindingForText(facialFindings.acnePresenceAndType) ? createFindingHtml("Acne Presence & Type", facialFindings.acnePresenceAndType, '#eab308') : ''}
            ${shouldDisplayFindingForText(facialFindings.acneSeverityCount) ? createFindingHtml("Acne Severity & Count", facialFindings.acneSeverityCount, '#f97316') : ''}
            ${shouldDisplayFindingForText(facialFindings.rosaceaLikePatterns) ? createFindingHtml("Rosacea-like Patterns", facialFindings.rosaceaLikePatterns, '#ef4444') : ''}
            ${shouldDisplayFindingForText(facialFindings.visibleDehydrationSigns) ? createFindingHtml("Dehydration Signs", facialFindings.visibleDehydrationSigns, '#60a5fa') : ''}
            ${shouldDisplayFindingForText(facialFindings.visualOiliness) ? createFindingHtml("Visual Oiliness", facialFindings.visualOiliness, '#22c55e') : ''}
        </div>
      </div>`;
    }

    if (ageYouthfulness) {
      html += `<div style="${panelStyle} --shadow-rgb: 0, 245, 212;">
        ${formatPanelTitleHtml("Youthfulness")}
        <div class="info-card-html" style="margin-bottom: 0.75rem; padding:0;"><h4 style="${infoCardTitleStyle} font-size:0.875rem;">Visual Age Estimate</h4><p style="${infoCardValueStyleBase} color: #00f5d4; font-size: 1.25rem;">${ageYouthfulness.estimatedFacialAgeVisual || 'N/A'}</p></div>
        ${generateHtmlMiniGauge("Youthfulness Index", parseScoreValue(ageYouthfulness.visualYouthfulnessIndex, 0, 100, "Visual Youthfulness Index"))}
        ${generateHtmlMiniGauge("Luminosity/Radiance", parseScoreValue(ageYouthfulness.skinLuminosityRadiance, 0, 5, "Skin Luminosity/Radiance"), '#00f5d4')}
        ${ageYouthfulness.assessment ? `<p style="${smallTextStyle} margin-top: 0.75rem; display: block;">${ageYouthfulness.assessment}</p>` : ''}
      </div>`;
    }
  
    if (wrinklesFineLines) {
      html += `<div style="${panelStyle} --shadow-rgb: 0, 245, 212;">
        ${formatPanelTitleHtml("Wrinkles & Lines")}
        <div style="display: flex; flex-direction: column; align-items: center; gap: 1rem;">
          ${generateSvgGaugeHtml("Overall Prominence", parseScoreValue(wrinklesFineLines.overallWrinkleProminenceIndex,0,5, "Overall Wrinkle Prominence Index"), 100, 8)}
          ${generateHtmlMiniGauge("Visible Skin Firmness", parseScoreValue(wrinklesFineLines.visibleSkinLaxityScore, 0, 100, "Visible Skin Firmness Score"))}
        </div>
        <div style="margin-top: 1rem;">${generateHtmlWrinkleBarChart(wrinklesFineLines)}</div>
      </div>`;
    }
  
    if (pigmentationIrregularities) {
      html += `<div style="${panelStyle} --shadow-rgb: 0, 245, 212;">
        ${formatPanelTitleHtml("Pigmentation")}
        ${generateSvgGaugeHtml("Uniformity Score", parseScoreValue(pigmentationIrregularities.overallPigmentationUniformityScore,0,100, "Overall Pigmentation Uniformity Score"), 100, 8)}
        ${generateHtmlMiniGauge("Discoloration Severity", parseScoreValue(pigmentationIrregularities.visibleDiscolorationSeverityIndex,0,5, "Visible Discoloration Severity Index"), '#00f5d4')}
        <p style="${smallTextStyle} margin-top: 0.5rem;">Sunspots: ${shouldDisplayFindingForText(pigmentationIrregularities.sunspotsLentigines) ? pigmentationIrregularities.sunspotsLentigines : "N/A"}</p>
      </div>`;
    }
  
    if (skinTextureSurfaceIrregularities) {
      html += `<div style="${panelStyle} --shadow-rgb: 0, 245, 212;">
        ${formatPanelTitleHtml("Skin Texture")}
        ${generateSvgGaugeHtml("Smoothness Score", parseScoreValue(skinTextureSurfaceIrregularities.overallSkinTextureSmoothnessScore, 0, 100, "Overall Skin Texture Smoothness Score"), 100, 8)}
        ${generateHtmlMiniGauge("Roughness Index", parseScoreValue(skinTextureSurfaceIrregularities.surfaceRoughnessIndex, 0, 100, "Surface Roughness Index"))}
        <p style="${smallTextStyle} margin-top: 0.5rem;">Pore Visibility: ${shouldDisplayFindingForText(skinTextureSurfaceIrregularities.poreVisibility) ? skinTextureSurfaceIrregularities.poreVisibility : "N/A"}</p>
      </div>`;
    }
  
    if (visibleRednessVascularity) {
      html += `<div style="${panelStyle} --shadow-rgb: 0, 245, 212;">
        ${formatPanelTitleHtml("Redness & Vascularity")}
        ${generateSvgGaugeHtml("Overall Redness", parseScoreValue(visibleRednessVascularity.overallVisibleRednessIndex, 0, 5, "Overall Visible Redness Index"), 100, 8)}
        <p style="${smallTextStyle} margin-top: 0.5rem;">Generalized Erythema: ${shouldDisplayFindingForText(visibleRednessVascularity.generalizedErythema) ? visibleRednessVascularity.generalizedErythema : "N/A"}</p>
        <p style="${smallTextStyle} margin-top: 0.25rem;">Visible Capillaries: ${shouldDisplayFindingForText(visibleRednessVascularity.visibleCapillariesTelangiectasias) ? visibleRednessVascularity.visibleCapillariesTelangiectasias : "N/A"}</p>
      </div>`;
    }
  
    if (fitzpatrickSunSafety) {
      html += `<div style="${panelStyle} --shadow-rgb: 0, 245, 212;">
        ${formatPanelTitleHtml("Fitzpatrick & Sun Safety")}
        ${generateHtmlFitzpatrickScale(fitzpatrickSunSafety)}
        ${generateHtmlMiniGauge("Photoaging Level", parseScoreValue(fitzpatrickSunSafety.observedPhotoagingLevel, 0, 4, "Photoaging Level"))}
        <p style="${smallTextStyle} margin-top: 0.75rem;">Advice: ${fitzpatrickSunSafety.sunProtectionAdvice || "N/A"}</p>
      </div>`;
    }
    html += `</div>`; 

    if (additionalObservations) {
        let deductionsHtml = "";
        let hasDisplayedItems = false;
        
        const parsedFacialAgeNum = overallSummary?.estimatedFacialAge ? parseFacialAge(overallSummary.estimatedFacialAge) : null;
        
        if (shouldDisplayFindingForText(additionalObservations.estimatedLifeExpectancy)) {
            const remainingLifespan = additionalObservations.estimatedLifeExpectancy ? parseLifeExpectancyRemaining(additionalObservations.estimatedLifeExpectancy) : null;
            let longevityBarHtml = '';
            if (parsedFacialAgeNum !== null && remainingLifespan !== null && remainingLifespan.avg > 0) {
                const totalProjected = parsedFacialAgeNum + remainingLifespan.avg;
                const livedPercent = totalProjected > 0 ? (parsedFacialAgeNum / totalProjected) * 100 : 0;
                const leftPercent = 100 - livedPercent;
                const livedColor = '#ff8c00'; // dashboard-accent-orange

                longevityBarHtml = `
                    <div style="width: 100%; margin-top: 4px;">
                        <div style="display: flex; height: 1rem; font-size: 0.65rem; border-radius: 0.25rem; overflow: hidden; background-color: #334155;">
                            ${livedPercent > 0 ? `<div style="width: ${livedPercent}%; background-color: ${livedColor}; display: flex; align-items: center; justify-content: center; color: white; font-weight: 600;" title="Lived: ${parsedFacialAgeNum.toFixed(0)} yrs (${livedPercent.toFixed(0)}%)"></div>` : ''}
                            ${leftPercent > 0 ? `<div style="width: ${leftPercent}%; background-color: #22c55e; display: flex; align-items: center; justify-content: center; color: white; font-weight: 600;" title="Est. Left: ${remainingLifespan.avg.toFixed(0)} yrs (${leftPercent.toFixed(0)}%)"></div>` : ''}
                        </div>
                        <div style="display: flex; justify-content: space-between; font-size: 0.75rem; margin-top: 2px;">
                             <span style="color: ${livedColor};">Lived: ${parsedFacialAgeNum.toFixed(0)}&nbsp;yrs</span>
                             <span style="color: #22c55e;">Left: ${remainingLifespan.avg.toFixed(0)}&nbsp;yrs</span>
                        </div>
                    </div>`;
            }
            deductionsHtml += `
                <div class="speculative-item">
                    <div class="speculative-item-content">
                        <div style="flex-grow: 1;">
                            <h5 class="speculative-label">${formatSpeculativeDeductionKeyForHtml('estimatedLifeExpectancy')}</h5>
                            <p class="speculative-value" style="color: #60a5fa;">${additionalObservations.estimatedLifeExpectancy}</p>
                             ${parsedFacialAgeNum !== null ? `<p class="facial-age-text">Facial Age: ${parsedFacialAgeNum.toFixed(0)} Years</p>` : ''}
                        </div>
                    </div>
                    ${longevityBarHtml}
                    ${additionalObservations.estimatedLifeExpectancyCertaintyScore ? generateHtmlMiniGauge("Certainty", parseScoreValue(additionalObservations.estimatedLifeExpectancyCertaintyScore,0,100,"Certainty")) : ''}
                </div>`;
            hasDisplayedItems = true;
        }

        const genderScaleCertStr = additionalObservations.genderPresentationVisualScaleCertaintyScore;
        if (shouldDisplayFindingForText(additionalObservations.genderPresentationVisualScale) && genderScaleCertStr) {
            const certScore = parseScoreValue(genderScaleCertStr, 0, 100, "Certainty");
            if (certScore.value > 25) {
                 deductionsHtml += `<div class="speculative-item">
                                   <h5 class="speculative-label">${formatSpeculativeDeductionKeyForHtml('genderPresentationVisualScale')}</h5>
                                   <p class="speculative-value">${additionalObservations.genderPresentationVisualScale}</p>
                                   ${generateHtmlMiniGauge("Certainty", certScore)}
                                 </div>`;
                hasDisplayedItems = true;
            }
        }
        
        Object.entries(additionalObservations).forEach(([key, value]) => {
            if (key === 'estimatedLifeExpectancy' || key === 'estimatedLifeExpectancyCertaintyScore' ||
                key === 'genderPresentationVisualScale' || key === 'genderPresentationVisualScaleCertaintyScore' || 
                key.endsWith('CertaintyScore') || !shouldDisplayFindingForText(value)) return;
            
            const certaintyKey = `${key}CertaintyScore` as keyof AdditionalObservations;
            const certaintyValue = additionalObservations[certaintyKey];

            if (certaintyValue) {
                const certScore = parseScoreValue(certaintyValue, 0, 100, "Certainty");
                if (certScore.value > 25) {
                    deductionsHtml += `<div class="speculative-item">
                                       <h5 class="speculative-label">${formatSpeculativeDeductionKeyForHtml(key)}</h5>
                                       <p class="speculative-value">${value}</p>
                                       ${generateHtmlMiniGauge("Certainty", certScore)}
                                     </div>`;
                    hasDisplayedItems = true;
                }
            }
        });
        
        if (hasDisplayedItems) {
            const magnifyingGlassIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" style="width:1em; height:1em; display:inline-block; vertical-align:middle;"><path fill-rule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clip-rule="evenodd" /></svg>`;
            html += `<div style="${panelStyle} --shadow-rgb: 255, 140, 0; grid-column: span 1 / span 1; @media (min-width: 768px) { grid-column: span 2 / span 2; } @media (min-width: 1024px) { grid-column: span 3 / span 3; }">`;
            html += formatPanelTitleHtml("Speculative Deductions", magnifyingGlassIcon, '#ff8c00'); 
            html += `<div style="display: grid; grid-template-columns: repeat(1, 1fr); gap: 0.5rem; @media (min-width: 640px) { grid-template-columns: repeat(2, 1fr); }">`;
            html += deductionsHtml;
            html += `</div></div>`;
        }
    }
  
    html += `
        </div> 
      </body>
      </html>
    `;
    return html;
  };
  

  const handleCopyHtmlReport = async () => {
    if (!analysisReport) {
      console.error("Cannot copy HTML report: Analysis report missing.");
      return;
    }
    const htmlReport = formatRichHtmlReport(analysisReport);
    const plainTextReport = formatPlainReport(analysisReport, treatmentRecommendations); 

    try {
      const htmlBlob = new Blob([htmlReport], { type: 'text/html' });
      const textBlob = new Blob([plainTextReport], { type: 'text/plain' });
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': htmlBlob,
          'text/plain': textBlob,
        })
      ]);
      setIsHtmlCopied(true);
      setTimeout(() => setIsHtmlCopied(false), 2500);
    } catch (err) {
      console.error('Failed to copy HTML report to clipboard: ', err);
      try {
        await navigator.clipboard.writeText(plainTextReport);
        alert('Failed to copy HTML report. Copied plain text version instead.');
        setIsTextCopied(true); 
        setTimeout(() => setIsTextCopied(false), 2500);
      } catch (textErr) {
        console.error('Failed to copy plain text fallback: ', textErr);
        alert('Failed to copy report. You may need to enable clipboard permissions or copy manually.');
      }
    }
  };

  const handleExportAsImage = async () => {
    const reportElement = document.getElementById('report-section');
    if (!reportElement) {
      alert("Report section not found. Cannot export image.");
      return;
    }

    setIsExportingImage(true);
    setImageExportSuccess(false);

    try {
      const canvas = await html2canvas(reportElement, {
        allowTaint: true,
        useCORS: true,
        backgroundColor: '#0f172a', 
        scale: window.devicePixelRatio || 1,
      });
      const image = canvas.toDataURL('image/jpeg', 0.9); 

      const link = document.createElement('a');
      link.href = image;
      link.download = 'BotoxOahu_Facial_Report.jpg';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setImageExportSuccess(true);
      setTimeout(() => setImageExportSuccess(false), 2500);
    } catch (error) {
      console.error("Error exporting image:", error);
      alert("Failed to export report as image. See console for details.");
    } finally {
      setIsExportingImage(false);
    }
  };

  const handleStartOver = () => {
    resetAllStateForNewImage();
    setUploaderKey(prevKey => prevKey + 1); 
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showAnalyzeButton = croppedImageElement && imageBase64 && !isProcessingImage && modelsLoaded && !isLoadingAnalysis && !isFetchingRecommendations;
  const showActionButtons = analysisReport && !isLoadingAnalysis && !isFetchingRecommendations; 


  return (
    <div className="relative min-h-screen p-4 sm:p-8 flex flex-col items-center">
      <AmbientScanBackground />
      <input 
        type="file" 
        accept="image/*" 
        capture="user" 
        ref={cameraFileInputRef} 
        onChange={handleCameraFileSelected} 
        className="hidden"
        aria-label="Take photo with camera"
      />
      <header className="w-full max-w-4xl mb-8 text-center bg-slate-800/50 backdrop-blur-md rounded-xl p-4 sm:p-6 shadow-lg border border-dashboard-border">
        <h1 className="text-3xl sm:text-4xl font-bold animated-gradient-text py-2 font-orbitron">
          Botox Oahu AI Facial Analysis
        </h1>
        <p className="text-dashboard-text-secondary mt-2 text-sm sm:text-base">
          Upload, or take a photo of a clear, full-frontal face. Our AI will analyze it and suggest potential aesthetic treatments.
        </p>
      </header>

      <main className="w-full max-w-4xl shadow-2xl rounded-lg p-6 sm:p-8 bg-slate-800/50 backdrop-blur-md border border-dashboard-border">
        {!modelsLoaded && !analysisError && (
          <div className="text-center py-4">
            <p className="text-lg text-dashboard-accent-teal animate-pulse">Loading face detection capabilities...</p>
          </div>
        )}

        {modelsLoaded && (
          <div className="flex flex-col items-center justify-center gap-4 mb-8">
            <h2 className="text-xl font-semibold text-dashboard-accent-teal mb-0 sm:mb-2 text-center font-orbitron">1. Provide Your Image</h2>
            <div className="flex flex-col sm:flex-row items-center sm:items-stretch justify-center gap-3 sm:gap-4 w-full">
                <ImageUploader 
                    key={uploaderKey} 
                    onImageUpload={handleImageUpload} 
                    disabled={!modelsLoaded || isProcessingImage || isLoadingAnalysis || isFetchingRecommendations} 
                />
                <button
                    onClick={handleTakePhotoClick}
                    disabled={!modelsLoaded || isProcessingImage || isLoadingAnalysis || isFetchingRecommendations}
                    className="px-6 py-3 bg-dashboard-accent-orange hover:bg-dashboard-accent-orange-dark text-slate-900 font-medium rounded-lg shadow-sm transition duration-150 ease-in-out focus:outline-none focus:ring-2 focus:ring-dashboard-accent-orange focus:ring-opacity-75 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center w-full sm:w-auto"
                    aria-label="Take a photo using device camera"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M4 5a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2V7a2 2 0 00-2-2h-1.586l-.293-.293A2 2 0 0013.121 4H6.879a2 2 0 00-1.414.586L5.172 5H4zm10 5a3 3 0 11-6 0 3 3 0 016 0zm-9 0a1 1 0 112 0 1 1 0 01-2 0z" clipRule="evenodd" />
                    </svg>
                    Take Photo
                </button>
            </div>
            <div className="mt-2 flex flex-col items-center gap-3 w-full max-w-2xl">
              <div className="flex flex-wrap items-center justify-center gap-4 text-sm">
                <label className="flex items-center gap-2 text-dashboard-text-secondary">
                  AI Engine
                  <select
                    className="rounded border border-dashboard-border bg-slate-900 px-2.5 py-1 text-dashboard-text"
                    value={aiProvider}
                    disabled={isLoadingAnalysis || isFetchingRecommendations}
                    onChange={(event) => {
                      const next = event.target.value === 'lmstudio' ? 'lmstudio' : 'gemini';
                      setAiProvider(next);
                      setLmStudioFeedback(null);
                      try {
                        window.localStorage.setItem('botoxOahu_aiProvider', next);
                      } catch {
                        // ignore storage errors
                      }
                    }}
                  >
                    <option value="gemini">Cloud Gemini</option>
                    <option value="lmstudio">LM Studio (Local / MedGemma)</option>
                  </select>
                </label>

                {croppedImageElement && faceLandmarks && (
                  <label className="flex items-center gap-2 text-dashboard-text-secondary">
                    Overlay landmarks
                    <select
                      className="rounded border border-dashboard-border bg-slate-900 px-2 py-1 text-dashboard-text"
                      value={landmarkDetector}
                      disabled={isLoadingAnalysis || isFetchingRecommendations}
                      onChange={event => setLandmarkDetector(event.target.value === 'face-api' ? 'face-api' : 'mediapipe')}
                    >
                      <option value="mediapipe">MediaPipe (dense mesh)</option>
                      <option value="face-api">face-api.js (68 points)</option>
                    </select>
                  </label>
                )}
              </div>

              {aiProvider === 'lmstudio' && (
                <div className="w-full rounded-lg border border-dashboard-border bg-slate-900/70 p-3.5 text-left text-xs sm:text-sm space-y-2.5">
                  <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
                    <label className="flex-1 flex flex-col gap-1 text-dashboard-text-secondary">
                      LM Studio Server URL
                      <input
                        type="text"
                        value={lmStudioUrl}
                        disabled={isLoadingAnalysis || isFetchingRecommendations}
                        placeholder="http://127.0.0.1:1234"
                        onChange={(event) => {
                          const val = event.target.value;
                          setLmStudioUrl(val);
                          try {
                            window.localStorage.setItem('botoxOahu_lmStudioUrl', val);
                          } catch {
                            // ignore storage errors
                          }
                        }}
                        className="rounded border border-dashboard-border bg-slate-950 px-2.5 py-1.5 text-dashboard-text focus:outline-none focus:border-dashboard-accent-teal"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={isTestingLmStudio || isLoadingAnalysis || isFetchingRecommendations}
                      onClick={async () => {
                        setIsTestingLmStudio(true);
                        setLmStudioFeedback(null);
                        try {
                          const { models, resolvedUrl } = await fetchLmStudioModels(lmStudioUrl);
                          setLmStudioModels(models);
                          if (models.length > 0 && !models.includes(lmStudioModel)) {
                            setLmStudioModel(models[0]);
                            try {
                              window.localStorage.setItem('botoxOahu_lmStudioModel', models[0]);
                            } catch {
                              // ignore storage errors
                            }
                          }
                          setLmStudioFeedback({
                            ok: models.length > 0,
                            text:
                              models.length > 0
                                ? `Connected to ${resolvedUrl} (${models.length} model${models.length === 1 ? '' : 's'} available).`
                                : `Connected to ${resolvedUrl}, but no model is loaded yet. Load a vision-capable MedGemma model in LM Studio.`,
                          });
                        } catch (err) {
                          setLmStudioFeedback({
                            ok: false,
                            text: err instanceof Error ? err.message : 'Unable to reach LM Studio server.',
                          });
                        } finally {
                          setIsTestingLmStudio(false);
                        }
                      }}
                      className="px-3.5 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-dashboard-text font-medium transition disabled:opacity-50 whitespace-nowrap"
                    >
                      {isTestingLmStudio ? 'Connecting...' : 'Load Models'}
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
                    <label className="flex-1 flex flex-col gap-1 text-dashboard-text-secondary">
                      Model ID (optional — uses first loaded model if blank)
                      {lmStudioModels.length > 0 ? (
                        <select
                          value={lmStudioModel}
                          disabled={isLoadingAnalysis || isFetchingRecommendations}
                          onChange={(event) => {
                            const val = event.target.value;
                            setLmStudioModel(val);
                            try {
                              window.localStorage.setItem('botoxOahu_lmStudioModel', val);
                            } catch {
                              // ignore storage errors
                            }
                          }}
                          className="rounded border border-dashboard-border bg-slate-950 px-2.5 py-1.5 text-dashboard-text"
                        >
                          {lmStudioModels.map((modelId) => (
                            <option key={modelId} value={modelId}>
                              {modelId}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={lmStudioModel}
                          disabled={isLoadingAnalysis || isFetchingRecommendations}
                          placeholder="e.g. medgemma-4b-it (auto-detects if empty)"
                          onChange={(event) => {
                            const val = event.target.value;
                            setLmStudioModel(val);
                            try {
                              window.localStorage.setItem('botoxOahu_lmStudioModel', val);
                            } catch {
                              // ignore storage errors
                            }
                          }}
                          className="rounded border border-dashboard-border bg-slate-950 px-2.5 py-1.5 text-dashboard-text focus:outline-none focus:border-dashboard-accent-teal"
                        />
                      )}
                    </label>
                  </div>

                  {lmStudioFeedback && (
                    <p className={lmStudioFeedback.ok ? 'text-emerald-300 text-xs' : 'text-amber-300 text-xs'}>
                      {lmStudioFeedback.text}
                    </p>
                  )}
                </div>
              )}
            </div>
            {showAnalyzeButton && (
                <button
                onClick={handleAnalyze}
                disabled={isLoadingAnalysis || isFetchingRecommendations} 
                className="mt-6 px-8 py-3 bg-gradient-to-r from-dashboard-accent-blue to-dashboard-accent-teal hover:from-dashboard-accent-blue-dark hover:to-dashboard-accent-teal-dark text-white font-semibold rounded-lg shadow-md transition-transform duration-150 ease-in-out hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-opacity-50 disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto font-orbitron"
                aria-label="Analyze Face and Get Suggestions"
                >
                2. Analyze & Get Suggestions
                </button>
            )}
          </div>
        )}
        
        {isProcessingImage && (
          <div className="text-center py-4">
            <div className="flex justify-center items-center">
              <div className="w-6 h-6 border-2 border-t-dashboard-accent-teal border-r-dashboard-accent-teal border-b-dashboard-accent-teal border-l-slate-700 rounded-full animate-spin mr-2"></div>
              <p className="text-md text-dashboard-text-secondary">Processing image: Cropping face...</p>
            </div>
          </div>
        )}

        {croppedImageElement && !isProcessingImage && (
          <div className="my-6 flex flex-col items-center" aria-label="Image preview area">
            <figure className="border border-dashboard-border rounded-lg p-1 shadow-lg w-full max-h-[75vh] flex justify-center items-center bg-black/20">
              <ImageWithLandmarksCanvas
                image={croppedImageElement}
                landmarks={faceLandmarks}
                landmarkDetector={landmarkDetector}
                cropBox={cropBox}
                startAnimation={isAnimatingLandmarks}
                analysisReport={analysisReport}
                appError={analysisError || recommendationError}
                facialAnalysisCompleted={facialAnalysisCompleted} 
              />
            </figure>
            <LiveAiFeed
              items={liveFeedItems}
              isActive={isLoadingAnalysis || isFetchingRecommendations}
              phaseTitle={isLoadingAnalysis ? 'AI Facial Analysis Running' : 'Personalizing Treatment Plan'}
            />
          </div>
        )}
        
        {analysisError && !isLoadingAnalysis && !isProcessingImage && <ErrorMessage message={analysisError} />}
        
        {showReportSection && (
            <section id="report-section" className="mt-8" aria-live="polite">
                {isLoadingAnalysis && <LoadingSpinner />}
                {analysisError && !isLoadingAnalysis && <ErrorMessage message={analysisError} />}
                {analysisReport && !isLoadingAnalysis && !analysisError && (
                    <>
                        <h2 className="text-2xl sm:text-3xl font-semibold text-dashboard-accent-teal mb-6 text-center font-orbitron">Facial Analysis Dashboard</h2>
                        <ReportDisplay 
                            report={analysisReport} 
                        />
                    </>
                )}

                {isFetchingRecommendations && !analysisError && <TreatmentTechSpinner />}
                {recommendationError && !isFetchingRecommendations && <ErrorMessage message={recommendationError} />}
                {treatmentRecommendations && !isFetchingRecommendations && !recommendationError && analysisReport && (
                    <div className="mt-10"> 
                        <TreatmentRecommendationsDisplay recommendations={treatmentRecommendations} />
                    </div>
                )}
            </section>
        )}
        
        {showActionButtons && (
            <div className="mt-10 pt-6 border-t-2 border-dashboard-border flex flex-col sm:flex-row flex-wrap justify-center items-center gap-4 sm:gap-6">
                <button
                    onClick={handleStartOver}
                    className="px-8 py-3 bg-dashboard-accent-green hover:bg-dashboard-accent-green-dark text-white font-semibold rounded-lg shadow-md transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-dashboard-accent-green focus:ring-opacity-50 hover:scale-105 w-full sm:w-auto font-orbitron"
                    aria-label="Start over with a new photo"
                >
                    <span className="flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m-15.357-2a8.001 8.001 0 0115.357-2m0 0H15" />
                        </svg>
                        Start Over
                    </span>
                </button>
                <button
                    onClick={handleCopyTextReport}
                    className={`px-8 py-3 text-white font-semibold rounded-lg shadow-md transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-opacity-50 w-full sm:w-auto font-orbitron
                                ${isTextCopied 
                                    ? 'bg-green-500 hover:bg-green-600 focus:ring-green-400' 
                                    : 'bg-gradient-to-r from-dashboard-accent-pink to-purple-600 hover:from-dashboard-accent-pink-dark hover:to-purple-700 focus:ring-pink-500 hover:scale-105'
                                }`}
                    aria-label={isTextCopied ? "Copied Text Report!" : "Copy Text Report & Recommendations"}
                >
                    {isTextCopied ? (
                        <span className="flex items-center justify-center">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                            Copied Text!
                        </span>
                    ) : (
                        <span className="flex items-center justify-center">
                             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                             </svg>
                            Copy Text Report
                        </span>
                    )}
                </button>
                 <button
                    onClick={handleCopyHtmlReport}
                    className={`px-8 py-3 text-white font-semibold rounded-lg shadow-md transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-opacity-50 w-full sm:w-auto font-orbitron
                                ${isHtmlCopied 
                                    ? 'bg-green-500 hover:bg-green-600 focus:ring-green-400' 
                                    : 'bg-gradient-to-r from-dashboard-accent-orange to-yellow-600 hover:from-dashboard-accent-orange-dark hover:to-yellow-700 focus:ring-orange-500 hover:scale-105'
                                }`}
                    aria-label={isHtmlCopied ? "Copied HTML Report!" : "Copy HTML Dashboard Report"}
                >
                    {isHtmlCopied ? (
                        <span className="flex items-center justify-center">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                            Copied HTML!
                        </span>
                    ) : (
                        <span className="flex items-center justify-center">
                             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                             </svg>
                            Copy Report
                        </span>
                    )}
                </button>
                <button
                    onClick={handleExportAsImage}
                    disabled={isExportingImage}
                    className={`px-8 py-3 text-white font-semibold rounded-lg shadow-md transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-opacity-50 w-full sm:w-auto font-orbitron
                                ${imageExportSuccess 
                                    ? 'bg-green-500 hover:bg-green-600 focus:ring-green-400' 
                                    : isExportingImage 
                                        ? 'bg-gray-500 cursor-not-allowed'
                                        : 'bg-gradient-to-r from-teal-500 to-cyan-600 hover:from-teal-600 hover:to-cyan-700 focus:ring-cyan-500 hover:scale-105'
                                }`}
                    aria-label={isExportingImage ? "Exporting image..." : imageExportSuccess ? "Image exported successfully!" : "Export report as JPG image"}
                >
                    {isExportingImage ? (
                        <span className="flex items-center justify-center">
                            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Exporting...
                        </span>
                    ) : imageExportSuccess ? (
                        <span className="flex items-center justify-center">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                            Exported!
                        </span>
                    ) : (
                        <span className="flex items-center justify-center">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                               <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                            Export as Image
                        </span>
                    )}
                </button>
            </div>
        )}

      </main>
      
      <div className="w-full max-w-4xl mt-12">
        <Disclaimer />
      </div>

      <footer className="w-full max-w-4xl mt-12 text-center text-dashboard-text-secondary text-xs bg-slate-800/50 backdrop-blur-md rounded-xl p-4 shadow-lg border border-dashboard-border">
        <p>&copy; {new Date().getFullYear()} Botox Oahu AI Facial Analysis. For informational purposes only.</p>
         <p>Face detection powered by face-api.js &amp; MediaPipe. AI Analysis by Gemini or Local LM Studio.</p>
      </footer>
    </div>
  );
};

export default App;
;