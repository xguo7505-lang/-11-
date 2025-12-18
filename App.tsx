
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Scene from './components/Scene';
import OverlayUI from './components/OverlayUI';
import { ShapeType, GestureMode, HandData, SystemStatus } from './types';

// Use external types defined in the scripts loaded in index.html
declare var Hands: any;
declare var Camera: any;

const App: React.FC = () => {
  const [currentShape, setCurrentShape] = useState<ShapeType>('sphere');
  const [baseColor, setBaseColor] = useState('#00ffff');
  const [loading, setLoading] = useState(true);
  const [handData, setHandData] = useState<HandData>({
    isDetected: false,
    influence: 0,
    mode: GestureMode.NONE,
    rotationVelocity: { x: 0, y: 0, z: 0 }
  });
  const [status, setStatus] = useState<SystemStatus>({ online: false, lastUpdate: 0 });

  const videoRef = useRef<HTMLVideoElement>(null);
  const stateRef = useRef({
    previousFingerPos: { x: 0, y: 0 },
    smoothedFingerPos: { x: 0, y: 0 },
    rotationVelocity: { x: 0, y: 0, z: 0 },
    isTrackingRotation: false,
    isTrackingRoll: false,
    smoothedIndexTip: { x: 0, y: 0 },
    smoothedMiddleTip: { x: 0, y: 0 },
    previousRollAngle: 0,
    currentStableMode: GestureMode.SCALE,
    modeFrameCounter: 0,
    lastTimeHandDetected: 0,
    handInfluence: 0,
  });

  useEffect(() => {
    if (!videoRef.current) return;

    const hands = new Hands({
      locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });

    hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    hands.onResults((results: any) => {
      const now = Date.now();
      const s = stateRef.current;

      if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        setStatus({ online: true, lastUpdate: now });
        s.lastTimeHandDetected = now;
        const landmarks = results.multiHandLandmarks[0];

        const getDist = (i: number, j: number) => 
          Math.sqrt(Math.pow(landmarks[i].x - landmarks[j].x, 2) + Math.pow(landmarks[i].y - landmarks[j].y, 2));

        const isIndexOpen = getDist(8, 0) > getDist(6, 0) * 1.1;
        const isMiddleOpen = getDist(12, 0) > getDist(10, 0) * 1.1;
        const isRingOpen = getDist(16, 0) > getDist(14, 0) * 1.1;
        const isPinkyOpen = getDist(20, 0) > getDist(18, 0) * 1.1;

        let detectedMode = GestureMode.SCALE;
        if (isRingOpen || isPinkyOpen) detectedMode = GestureMode.SCALE;
        else if (isIndexOpen && isMiddleOpen) detectedMode = GestureMode.ROLL;
        else if (isIndexOpen && !isMiddleOpen) detectedMode = GestureMode.ROTATE;

        // Mode smoothing
        if (detectedMode === s.currentStableMode) {
          s.modeFrameCounter = 0;
        } else {
          s.modeFrameCounter++;
          if (s.modeFrameCounter > 4) {
            s.currentStableMode = detectedMode;
            s.modeFrameCounter = 0;
            s.isTrackingRotation = false;
            s.isTrackingRoll = false;
          }
        }

        // Logic for specific modes
        if (s.currentStableMode === GestureMode.ROLL) {
          const rawIndex = landmarks[8];
          const rawMiddle = landmarks[12];
          if (!s.isTrackingRoll) {
            s.smoothedIndexTip = { x: rawIndex.x, y: rawIndex.y };
            s.smoothedMiddleTip = { x: rawMiddle.x, y: rawMiddle.y };
            s.previousRollAngle = Math.atan2(rawIndex.y - rawMiddle.y, rawIndex.x - rawMiddle.x);
            s.isTrackingRoll = true;
          } else {
            const f = 0.2;
            s.smoothedIndexTip.x += (rawIndex.x - s.smoothedIndexTip.x) * f;
            s.smoothedIndexTip.y += (rawIndex.y - s.smoothedIndexTip.y) * f;
            s.smoothedMiddleTip.x += (rawMiddle.x - s.smoothedMiddleTip.x) * f;
            s.smoothedMiddleTip.y += (rawMiddle.y - s.smoothedMiddleTip.y) * f;
          }
          const currentAngle = Math.atan2(s.smoothedIndexTip.y - s.smoothedMiddleTip.y, s.smoothedIndexTip.x - s.smoothedMiddleTip.x);
          let deltaAngle = currentAngle - s.previousRollAngle;
          if (deltaAngle > Math.PI) deltaAngle -= 2 * Math.PI;
          if (deltaAngle < -Math.PI) deltaAngle += 2 * Math.PI;
          s.rotationVelocity.z = s.rotationVelocity.z * 0.96 + (-deltaAngle * 1.5) * 0.3;
          s.previousRollAngle = currentAngle;
        } 
        else if (s.currentStableMode === GestureMode.ROTATE) {
          const rawX = landmarks[8].x;
          const rawY = landmarks[8].y;
          if (!s.isTrackingRotation) {
            s.smoothedFingerPos = { x: rawX, y: rawY };
            s.previousFingerPos = { x: rawX, y: rawY };
            s.isTrackingRotation = true;
          }
          s.smoothedFingerPos.x += (rawX - s.smoothedFingerPos.x) * 0.2;
          s.smoothedFingerPos.y += (rawY - s.smoothedFingerPos.y) * 0.2;
          const dx = s.smoothedFingerPos.x - s.previousFingerPos.x;
          const dy = s.smoothedFingerPos.y - s.previousFingerPos.y;
          if (Math.abs(dx) > 0.005 || Math.abs(dy) > 0.005) {
            const sensitivity = 3.5;
            if (Math.abs(dx) > Math.abs(dy)) s.rotationVelocity.y -= dx * sensitivity;
            else s.rotationVelocity.x += dy * sensitivity;
          }
          s.previousFingerPos = { ...s.smoothedFingerPos };
        } 
        else {
          // Scale mode
          const tips = [4, 8, 12, 16, 20];
          const avgDist = tips.reduce((sum, idx) => sum + getDist(idx, 0), 0) / 5;
          const openness = Math.max(0, Math.min(1, (avgDist - 0.08) / (0.4 - 0.08)));
          s.handInfluence += (openness - s.handInfluence) * 0.2;
        }

        // Clamp & Dampen global velocities
        s.rotationVelocity.x *= 0.92;
        s.rotationVelocity.y *= 0.92;
        s.rotationVelocity.z *= 0.96;

        setHandData({
          isDetected: true,
          influence: s.handInfluence,
          mode: s.currentStableMode,
          rotationVelocity: { ...s.rotationVelocity }
        });
      } else {
        if (now - s.lastTimeHandDetected > 800) {
          setStatus({ online: false, lastUpdate: now });
          setHandData(prev => ({ ...prev, isDetected: false }));
          s.handInfluence *= 0.98; // Fall back
          s.rotationVelocity = { x: 0, y: 0, z: 0 };
        }
      }
    });

    const camera = new Camera(videoRef.current, {
      onFrame: async () => {
        await hands.send({ image: videoRef.current! });
      },
      width: 640,
      height: 480
    });

    camera.start().then(() => {
      setLoading(false);
    });

    return () => {
      camera.stop();
    };
  }, []);

  const handleToggleFullScreen = useCallback(() => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
    else if (document.exitFullscreen) document.exitFullscreen();
  }, []);

  return (
    <div className="relative w-screen h-screen bg-black overflow-hidden font-sans">
      <video ref={videoRef} className="hidden" playsInline />
      
      {loading && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black transition-opacity duration-1000">
           <div className="w-16 h-16 border-4 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin shadow-[0_0_20px_rgba(6,182,212,0.5)] mb-8" />
           <p className="text-cyan-400 font-mono tracking-widest text-sm uppercase animate-pulse">Initializing Particle Engine...</p>
        </div>
      )}

      <Scene 
        currentShape={currentShape} 
        baseColor={baseColor} 
        handData={handData} 
      />

      <OverlayUI 
        currentShape={currentShape}
        onShapeChange={setCurrentShape}
        currentColor={baseColor}
        onColorChange={setBaseColor}
        gestureMode={handData.mode}
        status={status}
        onToggleFullScreen={handleToggleFullScreen}
      />
    </div>
  );
};

export default App;
