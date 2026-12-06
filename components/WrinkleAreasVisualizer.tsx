
import React, { useEffect, useRef } from 'react';
import * as faceapi from 'face-api.js';
import { WrinklesFineLinesDetailed, WrinkleAreaDetail } from '../types';

interface WrinkleAreasVisualizerProps {
  imageSrc: string;
  landmarks: faceapi.FaceLandmarks68 | null;
  wrinkles: WrinklesFineLinesDetailed;
  cropBox: { x: number; y: number; width: number; height: number } | null;
}

// Helper to parse prominence for thresholding
const parseProminenceValue = (detail?: WrinkleAreaDetail): number => {
  if (!detail || !detail.prominence) return 0;
  const match = detail.prominence.match(/(\d+(\.\d+)?)\s*\/\s*5/);
  if (match && match[1]) return parseFloat(match[1]);
  
  // Handle text-based prominence if needed, or assume 0 if not X/5
  const lowerProminence = detail.prominence.toLowerCase();
  if (lowerProminence.includes("absent") || lowerProminence.includes("faint") || lowerProminence.includes("none")) return 0.5;
  if (lowerProminence.includes("mild")) return 1.5;
  if (lowerProminence.includes("moderate")) return 3;
  if (lowerProminence.includes("severe") || lowerProminence.includes("deep")) return 4.5;
  
  return 0;
};

const PROMINENCE_THRESHOLD = 1.0; // Only show indicators for wrinkles with prominence >= 1.0/5

const WrinkleAreasVisualizer: React.FC<WrinkleAreasVisualizerProps> = ({
  imageSrc,
  landmarks,
  wrinkles,
  cropBox,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const image = new Image();
    image.src = imageSrc;

    image.onload = () => {
      if (!canvas || !landmarks || !cropBox) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      canvas.width = image.naturalWidth * dpr;
      canvas.height = image.naturalHeight * dpr;
      canvas.style.width = `${image.naturalWidth}px`;
      canvas.style.height = `${image.naturalHeight}px`;
      ctx.scale(dpr, dpr);

      ctx.clearRect(0, 0, image.naturalWidth, image.naturalHeight);
      ctx.drawImage(image, 0, 0, image.naturalWidth, image.naturalHeight);

      // Shift landmarks to be relative to the cropped image
      const getShiftedPoint = (p: faceapi.Point) => ({
        x: p.x - cropBox.x,
        y: p.y - cropBox.y,
      });
      
      const shiftedLandmarks = {
        jawOutline: landmarks.getJawOutline().map(getShiftedPoint),
        leftEyeBrow: landmarks.getLeftEyeBrow().map(getShiftedPoint),
        rightEyeBrow: landmarks.getRightEyeBrow().map(getShiftedPoint),
        leftEye: landmarks.getLeftEye().map(getShiftedPoint),
        rightEye: landmarks.getRightEye().map(getShiftedPoint),
        nose: landmarks.getNose().map(getShiftedPoint),
        mouth: landmarks.getMouth().map(getShiftedPoint),
      };


      ctx.strokeStyle = 'rgba(255, 140, 0, 0.9)'; // Bright orange for high visibility
      ctx.lineWidth = Math.max(1.5, image.naturalWidth / 150);
      ctx.font = `bold ${Math.max(10, image.naturalWidth / 30)}px Orbitron, sans-serif`;
      ctx.fillStyle = 'rgba(255, 140, 0, 0.9)';
      const textOffset = image.naturalWidth / 35;

      // Forehead Lines
      if (parseProminenceValue(wrinkles.foreheadLines) >= PROMINENCE_THRESHOLD && shiftedLandmarks.leftEyeBrow.length && shiftedLandmarks.rightEyeBrow.length) {
        const leftBrowTop = Math.min(...shiftedLandmarks.leftEyeBrow.map(p => p.y));
        const rightBrowTop = Math.min(...shiftedLandmarks.rightEyeBrow.map(p => p.y));
        const browMidX = (shiftedLandmarks.leftEyeBrow[2].x + shiftedLandmarks.rightEyeBrow[2].x) / 2;
        const yPos = Math.min(leftBrowTop, rightBrowTop) - image.naturalHeight * 0.05;
        if (yPos > 0) {
            ctx.beginPath();
            ctx.moveTo(browMidX - image.naturalWidth * 0.15, yPos);
            ctx.lineTo(browMidX + image.naturalWidth * 0.15, yPos);
            ctx.stroke();
            ctx.fillText("F", browMidX + image.naturalWidth * 0.15 + textOffset / 4 , yPos + textOffset/3);
        }
      }

      // Glabellar Lines
      if (parseProminenceValue(wrinkles.glabellarLines) >= PROMINENCE_THRESHOLD && shiftedLandmarks.leftEyeBrow.length && shiftedLandmarks.rightEyeBrow.length) {
        const leftInnerBrow = shiftedLandmarks.leftEyeBrow[4]; // medial end of left eyebrow
        const rightInnerBrow = shiftedLandmarks.rightEyeBrow[0]; // medial end of right eyebrow
        const midX = (leftInnerBrow.x + rightInnerBrow.x) / 2;
        const midY = (leftInnerBrow.y + rightInnerBrow.y) / 2;
        ctx.beginPath();
        ctx.moveTo(midX, midY - image.naturalHeight * 0.03);
        ctx.lineTo(midX, midY + image.naturalHeight * 0.03);
        ctx.stroke();
        ctx.fillText("G", midX + textOffset/2, midY);
      }

      // Crow's Feet
      if (parseProminenceValue(wrinkles.crowsFeet) >= PROMINENCE_THRESHOLD) {
        if (shiftedLandmarks.leftEye.length) {
          const leftOuterCorner = shiftedLandmarks.leftEye[0];
          ctx.beginPath();
          for (let i = 0; i < 3; i++) {
            const angle = -Math.PI / 6 + (i * Math.PI / 6); // Spread lines
            ctx.moveTo(leftOuterCorner.x, leftOuterCorner.y);
            ctx.lineTo(leftOuterCorner.x - Math.cos(angle) * image.naturalWidth * 0.05, leftOuterCorner.y - Math.sin(angle) * image.naturalWidth * 0.05);
          }
          ctx.stroke();
          ctx.fillText("C", leftOuterCorner.x - image.naturalWidth*0.05 - textOffset, leftOuterCorner.y);
        }
        if (shiftedLandmarks.rightEye.length) {
          const rightOuterCorner = shiftedLandmarks.rightEye[3];
           ctx.beginPath();
          for (let i = 0; i < 3; i++) {
            const angle = -Math.PI / 6 + (i * Math.PI / 6);
            ctx.moveTo(rightOuterCorner.x, rightOuterCorner.y);
            ctx.lineTo(rightOuterCorner.x + Math.cos(angle) * image.naturalWidth * 0.05, rightOuterCorner.y - Math.sin(angle) * image.naturalWidth * 0.05);
          }
          ctx.stroke();
          ctx.fillText("C", rightOuterCorner.x + image.naturalWidth*0.05 + textOffset/2, rightOuterCorner.y);
        }
      }

      // Nasolabial Folds
      if (parseProminenceValue(wrinkles.nasolabialFolds) >= PROMINENCE_THRESHOLD && shiftedLandmarks.nose.length > 4 && shiftedLandmarks.mouth.length > 6) {
        const leftNoseWing = shiftedLandmarks.nose[4];
        const leftMouthCorner = shiftedLandmarks.mouth[0];
        const leftMidY = (leftNoseWing.y + leftMouthCorner.y) / 2;
        ctx.beginPath();
        ctx.moveTo(leftNoseWing.x, leftNoseWing.y);
        ctx.quadraticCurveTo(leftNoseWing.x + image.naturalWidth*0.03, leftMidY, leftMouthCorner.x, leftMouthCorner.y);
        ctx.stroke();
        ctx.fillText("N", leftNoseWing.x + image.naturalWidth*0.03 + textOffset/2, leftMidY);


        const rightNoseWing = shiftedLandmarks.nose[8];
        const rightMouthCorner = shiftedLandmarks.mouth[6];
        const rightMidY = (rightNoseWing.y + rightMouthCorner.y) / 2;
        ctx.beginPath();
        ctx.moveTo(rightNoseWing.x, rightNoseWing.y);
        ctx.quadraticCurveTo(rightNoseWing.x - image.naturalWidth*0.03, rightMidY, rightMouthCorner.x, rightMouthCorner.y);
        ctx.stroke();
        ctx.fillText("N", rightNoseWing.x - image.naturalWidth*0.03 - textOffset, rightMidY);
      }
      
      // Perioral Lines
      if (parseProminenceValue(wrinkles.perioralLines) >= PROMINENCE_THRESHOLD && shiftedLandmarks.mouth.length > 11) {
        const upperLipTop = shiftedLandmarks.mouth[2]; // Approx center of upper lip top edge
        const lowerLipBottom = shiftedLandmarks.mouth[8]; // Approx center of lower lip bottom edge
        const mouthCenterX = (shiftedLandmarks.mouth[0].x + shiftedLandmarks.mouth[6].x) / 2;

        ctx.beginPath();
        // Top lines
        for (let i = -2; i <= 2; i++) {
            if (i===0) continue;
            const xOffset = i * image.naturalWidth * 0.015;
            ctx.moveTo(mouthCenterX + xOffset, upperLipTop.y);
            ctx.lineTo(mouthCenterX + xOffset, upperLipTop.y - image.naturalHeight * 0.015);
        }
         // Bottom lines
        for (let i = -2; i <= 2; i++) {
            if (i===0) continue;
            const xOffset = i * image.naturalWidth * 0.015;
            ctx.moveTo(mouthCenterX + xOffset, lowerLipBottom.y);
            ctx.lineTo(mouthCenterX + xOffset, lowerLipBottom.y + image.naturalHeight * 0.015);
        }
        ctx.stroke();
        ctx.fillText("P", mouthCenterX, lowerLipBottom.y + image.naturalHeight * 0.015 + textOffset);
      }

    };

    return () => { // Cleanup
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      }
    };
  }, [imageSrc, landmarks, wrinkles, cropBox]);

  return (
     <canvas 
        ref={canvasRef} 
        className="w-full h-full object-contain"
        aria-label="User's face with highlighted wrinkle areas" 
    />
  );
};

export default WrinkleAreasVisualizer;
