import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Upload,
  Camera,
  Sparkles,
  MapPin,
  LocateFixed,
  Check,
  X,
  Plus,
  Video as VideoIcon,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
  Save,
  Inbox,
  Play,
  Square,
  Radio,
} from 'lucide-react';
import type {
  BoundingBox,
  DetectedCandidate,
  HazardRecord,
  HazardType,
  OperatorSession,
  SeverityLevel,
} from '../types.ts';
import { SeverityIndicator } from './HazardBadge.tsx';
import { HazardGoogleMap } from './HazardGoogleMap.tsx';

interface CaptureViewProps {
  session: OperatorSession;
  existingHazards: HazardRecord[];
  onSavedToInbox: () => Promise<void>;
  onNavigateToInbox: () => void;
}

const SAMPLE_FEEDS = [
  {
    id: 'sample-pothole',
    label: 'Oakridge Ave & 4th St — Bike Lane Pothole',
    roadName: 'Oakridge Ave & 4th St (Northbound)',
    lat: 47.6062,
    lng: -122.3321,
    imageUrl: '/src/assets/images/pothole_dashcam_1797496596568.jpg',
  },
  {
    id: 'sample-cracks',
    label: '742 Maplewood Blvd — Alligator Cracking',
    roadName: '742 Maplewood Blvd',
    lat: 47.6114,
    lng: -122.3264,
    imageUrl: '/src/assets/images/cracked_road_dashcam_1797496596196.jpg',
  },
  {
    id: 'sample-edge',
    label: 'Riverview Rd Milepost 8 — Road Edge Washout',
    roadName: 'Riverview Rd near Milepost 8',
    lat: 47.5985,
    lng: -122.3412,
    imageUrl: '/src/assets/images/damaged_edge_dashcam_1797496596378.jpg',
  },
  {
    id: 'sample-water',
    label: 'Harbor Pkwy & Pine St — Standing Stormwater',
    roadName: 'Harbor Pkwy & Pine St',
    lat: 47.6095,
    lng: -122.3395,
    imageUrl: '/src/assets/images/standing_water_dashcam_1797496596219.jpg',
  },
];

const ALL_CATEGORIES: HazardType[] = [
  'Pothole',
  'Cracked Surface',
  'Damaged Road Edge',
  'Standing Water',
  'Debris / Obstacle',
];

interface AnalyzeResponse {
  error?: string;
  roadConditionSummary?: string;
  hazards?: Array<{
    type: HazardType;
    severity: SeverityLevel;
    confidence: number;
    description: string;
    recommendedAction: string;
    boundingBox: BoundingBox;
  }>;
}

export const CaptureView: React.FC<CaptureViewProps> = ({
  session,
  existingHazards,
  onSavedToInbox,
  onNavigateToInbox,
}) => {
  const [sourceMode, setSourceMode] = useState<'camera' | 'upload' | 'sample'>('camera');
  const [selectedSampleId, setSelectedSampleId] = useState(SAMPLE_FEEDS[0].id);

  const [previewImageUrl, setPreviewImageUrl] = useState<string>(SAMPLE_FEEDS[0].imageUrl);
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | null>(null);
  const [showCapturedOverlayFrame, setShowCapturedOverlayFrame] = useState(false);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isLiveDetectEnabled, setIsLiveDetectEnabled] = useState(true);
  const [autoStoreLiveToInbox, setAutoStoreLiveToInbox] = useState(true);
  const [liveFramesScanned, setLiveFramesScanned] = useState(0);
  const [liveHazardsStored, setLiveHazardsStored] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [roadName, setRoadName] = useState('Live Camera Patrol');
  const [lat, setLat] = useState(SAMPLE_FEEDS[0].lat);
  const [lng, setLng] = useState(SAMPLE_FEEDS[0].lng);
  const [inspectorNotes, setInspectorNotes] = useState('');
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanProgress, setScanProgress] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<DetectedCandidate[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const liveLoopTimerRef = useRef<number | null>(null);
  const liveLoopBusyRef = useRef(false);
  const unmountedRef = useRef(false);

  // Refs synced with latest state for autonomous camera loop
  const roadNameRef = useRef(roadName);
  const latRef = useRef(lat);
  const lngRef = useRef(lng);
  const notesRef = useRef(inspectorNotes);
  const autoStoreRef = useRef(autoStoreLiveToInbox);
  const liveDetectEnabledRef = useRef(isLiveDetectEnabled);

  useEffect(() => {
    roadNameRef.current = roadName;
  }, [roadName]);
  useEffect(() => {
    latRef.current = lat;
  }, [lat]);
  useEffect(() => {
    lngRef.current = lng;
  }, [lng]);
  useEffect(() => {
    notesRef.current = inspectorNotes;
  }, [inspectorNotes]);
  useEffect(() => {
    autoStoreRef.current = autoStoreLiveToInbox;
  }, [autoStoreLiveToInbox]);
  useEffect(() => {
    liveDetectEnabledRef.current = isLiveDetectEnabled;
  }, [isLiveDetectEnabled]);

  const stopCamera = useCallback(() => {
    if (liveLoopTimerRef.current) {
      window.clearTimeout(liveLoopTimerRef.current);
      liveLoopTimerRef.current = null;
    }
    liveLoopBusyRef.current = false;
    if (liveStreamRef.current) {
      liveStreamRef.current.getTracks().forEach((t) => t.stop());
      liveStreamRef.current = null;
    }
    setIsCameraActive(false);
  }, []);

  const captureVideoElementFrame = (videoEl: HTMLVideoElement): string => {
    if (!videoEl.videoWidth || !videoEl.videoHeight) {
      throw new Error('Waiting for camera video dimensions...');
    }
    const canvas = document.createElement('canvas');
    const maxW = 1280;
    const vw = videoEl.videoWidth;
    const vh = videoEl.videoHeight;
    const scale = vw > maxW ? maxW / vw : 1;
    canvas.width = Math.round(vw * scale);
    canvas.height = Math.round(vh * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to acquire 2D canvas context.');
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.84);
  };

  const analyzeSingleFrame = useCallback(async (frameSource: string, frameRoadLabel: string): Promise<{
    summary: string;
    detected: DetectedCandidate[];
  }> => {
    const response = await fetch('/api/analyze-road', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl: frameSource, roadName: frameRoadLabel }),
    });

    const payload = (await response.json()) as AnalyzeResponse;
    if (!response.ok) {
      throw new Error(payload.error || 'AI road damage analysis failed.');
    }

    const detected: DetectedCandidate[] = (payload.hazards || []).map((item, idx) => ({
      tempId: `cand-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${idx}`,
      type: item.type,
      severity: item.severity,
      confidence: Math.round(item.confidence),
      description: item.description,
      recommendedAction: item.recommendedAction,
      boundingBox: item.boundingBox,
      frameUrl: frameSource,
      confirmed: true,
      dismissed: false,
    }));

    return {
      summary: payload.roadConditionSummary || 'Road inspection completed.',
      detected,
    };
  }, []);

  const persistCandidatesToInbox = useCallback(
    async (
      items: DetectedCandidate[],
      options: {
        sourceType: 'Video Footage' | 'Live Camera' | 'Road Frame';
        framesAnalyzed: number;
        durationSec: number;
        summary: string;
        fallbackImageUrl: string;
        overrideRoadName?: string;
        overrideLat?: number;
        overrideLng?: number;
        overrideNotes?: string;
      }
    ) => {
      if (items.length === 0) return 0;

      const finalRoad = (options.overrideRoadName ?? roadNameRef.current).trim() || 'Unnamed Road Segment';
      const finalLat = options.overrideLat ?? latRef.current;
      const finalLng = options.overrideLng ?? lngRef.current;
      const finalNotes = (options.overrideNotes ?? notesRef.current).trim();

      const response = await fetch('/api/hazards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hazards: items.map((item) => ({
            type: item.type,
            roadName: finalRoad,
            lat: finalLat,
            lng: finalLng,
            severity: item.severity,
            confidence: item.confidence,
            status: item.severity === 'High' ? 'Pending' : 'Needs Review',
            capturedAt: new Date().toISOString(),
            inspectorNotes: finalNotes || item.description,
            recommendedAction: item.recommendedAction,
            imageUrl: item.frameUrl || options.fallbackImageUrl,
            boundingBox: item.boundingBox,
            operatorId: session.operatorId,
          })),
          inspection: {
            roadName: finalRoad,
            operatorId: session.operatorId,
            sourceType: options.sourceType,
            framesAnalyzed: options.framesAnalyzed,
            durationSec: options.durationSec,
            distanceKm: Number((options.framesAnalyzed * 0.35).toFixed(1)) || 1.0,
            summary: options.summary,
          },
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to save hazards to Inbox.');
      }
      await onSavedToInbox();
      return items.length;
    },
    [onSavedToInbox, session.operatorId]
  );

  // Continuous real-time detection loop directly from the live camera during capture
  const runLiveCameraTick = useCallback(async () => {
    if (
      unmountedRef.current ||
      !liveDetectEnabledRef.current ||
      liveLoopBusyRef.current ||
      !liveVideoRef.current ||
      liveVideoRef.current.readyState < 2 ||
      liveVideoRef.current.videoWidth === 0
    ) {
      return;
    }

    liveLoopBusyRef.current = true;
    setIsAnalyzing(true);
    setScanProgress('Detecting hazards directly from live camera...');
    setAnalysisError(null);

    try {
      const frameDataUrl = captureVideoElementFrame(liveVideoRef.current);
      const { summary, detected } = await analyzeSingleFrame(frameDataUrl, roadNameRef.current);

      if (unmountedRef.current) return;

      setLiveFramesScanned((n) => n + 1);
      setCandidates(detected);
      setAiSummary(summary);
      setPreviewImageUrl(frameDataUrl);

      if (detected.length > 0 && autoStoreRef.current) {
        setScanProgress(`Storing ${detected.length} live camera hazard(s) to Inbox...`);
        const saved = await persistCandidatesToInbox(detected, {
          sourceType: 'Live Camera',
          framesAnalyzed: 1,
          durationSec: 4,
          summary,
          fallbackImageUrl: frameDataUrl,
        });
        if (!unmountedRef.current) {
          setLiveHazardsStored((n) => n + saved);
          setSaveFeedback(
            `Live camera detected ${saved} hazard(s) during capture and stored them to Hazard Inbox.`
          );
        }
      }
    } catch (err: unknown) {
      if (!unmountedRef.current) {
        setAnalysisError(err instanceof Error ? err.message : 'Live camera AI scan encountered an error.');
      }
    } finally {
      liveLoopBusyRef.current = false;
      if (!unmountedRef.current) {
        setIsAnalyzing(false);
        setScanProgress(null);
      }
    }
  }, [analyzeSingleFrame, persistCandidatesToInbox]);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setAnalysisError(null);
    setShowCapturedOverlayFrame(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Live camera API is unavailable in this browser context. Use Upload MP4 / Photo or Dashcam Samples.'
      );
      setIsCameraActive(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      if (unmountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      liveStreamRef.current = stream;
      setIsCameraActive(true);
    } catch (err: unknown) {
      setCameraError(
        err instanceof Error
          ? `Camera unavailable: ${err.message}. You can retry camera access, upload MP4 road footage, or test with Dashcam Samples.`
          : 'Camera permission denied or device unavailable.'
      );
      setIsCameraActive(false);
    }
  }, []);

  // Attach MediaStream to <video> whenever camera becomes active
  useEffect(() => {
    if (isCameraActive && liveVideoRef.current && liveStreamRef.current) {
      liveVideoRef.current.srcObject = liveStreamRef.current;
    }
  }, [isCameraActive]);

  // Auto-start live camera when entering Capture in camera mode
  useEffect(() => {
    unmountedRef.current = false;
    if (sourceMode === 'camera') {
      void startCamera();
    }
    return () => {
      unmountedRef.current = true;
      stopCamera();
    };
  }, []);

  // Watch device GPS coordinates automatically while live camera capture is active
  useEffect(() => {
    if (sourceMode !== 'camera' || !isCameraActive || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(5)));
        setLng(Number(pos.coords.longitude.toFixed(5)));
        setGpsStatus('Live GPS locked');
      },
      () => {
        // Keep manual / map coordinates silently if browser blocks GPS
      },
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [sourceMode, isCameraActive]);

  // Drive continuous non-overlapping live detection ticks while camera is active & live detect is ON
  useEffect(() => {
    if (sourceMode !== 'camera' || !isCameraActive || !isLiveDetectEnabled) {
      if (liveLoopTimerRef.current) {
        window.clearTimeout(liveLoopTimerRef.current);
        liveLoopTimerRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const scheduleNext = (delayMs: number) => {
      if (cancelled) return;
      liveLoopTimerRef.current = window.setTimeout(async () => {
        if (cancelled) return;
        await runLiveCameraTick();
        if (!cancelled) {
          scheduleNext(2500);
        }
      }, delayMs);
    };

    // Kick off first live detection shortly after camera video renders frames
    scheduleNext(900);

    return () => {
      cancelled = true;
      if (liveLoopTimerRef.current) {
        window.clearTimeout(liveLoopTimerRef.current);
        liveLoopTimerRef.current = null;
      }
    };
  }, [sourceMode, isCameraActive, isLiveDetectEnabled, runLiveCameraTick]);

  useEffect(() => {
    return () => {
      if (uploadedVideoUrl) {
        URL.revokeObjectURL(uploadedVideoUrl);
      }
    };
  }, [uploadedVideoUrl]);

  const handleModeSwitch = (mode: 'camera' | 'upload' | 'sample') => {
    setSourceMode(mode);
    setAnalysisError(null);
    setSaveFeedback(null);
    setScanProgress(null);
    setShowCapturedOverlayFrame(false);
    setCandidates([]);
    setAiSummary(null);

    if (mode === 'camera') {
      setRoadName('Live Camera Patrol');
      void startCamera();
    } else {
      stopCamera();
    }

    if (mode === 'sample') {
      const sample = SAMPLE_FEEDS.find((s) => s.id === selectedSampleId) ?? SAMPLE_FEEDS[0];
      setPreviewImageUrl(sample.imageUrl);
      setRoadName(sample.roadName);
      setLat(sample.lat);
      setLng(sample.lng);
      setUploadedVideoUrl(null);
    } else if (mode === 'upload') {
      if (!uploadedVideoUrl) {
        setPreviewImageUrl('');
      }
    }
  };

  const handleSampleChange = (id: string) => {
    setSelectedSampleId(id);
    const sample = SAMPLE_FEEDS.find((s) => s.id === id);
    if (sample) {
      setPreviewImageUrl(sample.imageUrl);
      setRoadName(sample.roadName);
      setLat(sample.lat);
      setLng(sample.lng);
      setCandidates([]);
      setAiSummary(null);
      setAnalysisError(null);
      setSaveFeedback(null);
      setShowCapturedOverlayFrame(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnalysisError(null);
    setSaveFeedback(null);
    setCandidates([]);
    setAiSummary(null);
    setShowCapturedOverlayFrame(false);

    if (file.type.startsWith('video/')) {
      if (uploadedVideoUrl) URL.revokeObjectURL(uploadedVideoUrl);
      const url = URL.createObjectURL(file);
      setUploadedVideoUrl(url);
      setPreviewImageUrl('');
      setRoadName(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    } else if (file.type.startsWith('image/')) {
      setUploadedVideoUrl(null);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPreviewImageUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
      setRoadName(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    } else {
      setAnalysisError('Please select a valid video (MP4, WebM, MOV) or image (JPG, PNG, WebP) file.');
    }
  };

  const runAiRoadAnalysis = async (autoStoreToInbox: boolean) => {
    if (liveLoopBusyRef.current) return;
    setIsAnalyzing(true);
    setScanProgress(autoStoreToInbox ? 'Capturing road frame & detecting all hazards...' : 'Scanning road frame...');
    setAnalysisError(null);
    setSaveFeedback(null);

    try {
      let frameSource = previewImageUrl;

      if (sourceMode === 'upload' && uploadedVideoUrl && videoRef.current) {
        if (videoRef.current.readyState < 2) {
          throw new Error('Video is still loading. Play or wait a moment before scanning.');
        }
        frameSource = captureVideoElementFrame(videoRef.current);
        setPreviewImageUrl(frameSource);
        setShowCapturedOverlayFrame(true);
      } else if (sourceMode === 'camera') {
        if (!isCameraActive || !liveVideoRef.current) {
          throw new Error('Enable the live camera feed first to capture road footage.');
        }
        frameSource = captureVideoElementFrame(liveVideoRef.current);
        setPreviewImageUrl(frameSource);
      }

      if (!frameSource) {
        throw new Error('Upload a road video/photo or select a dashcam sample first.');
      }

      const { summary, detected } = await analyzeSingleFrame(frameSource, roadName);

      setCandidates(detected);
      setAiSummary(summary);
      if (detected.length > 0 && !inspectorNotes.trim()) {
        setInspectorNotes(detected[0].description);
      }

      if (autoStoreToInbox) {
        if (detected.length === 0) {
          setSaveFeedback('Road frame scanned cleanly — no surface hazards detected to store.');
        } else {
          setScanProgress(`Storing ${detected.length} detected hazard(s) to Inbox...`);
          const count = await persistCandidatesToInbox(detected, {
            sourceType:
              sourceMode === 'camera'
                ? 'Live Camera'
                : sourceMode === 'upload' && uploadedVideoUrl
                  ? 'Video Footage'
                  : 'Road Frame',
            framesAnalyzed: 1,
            durationSec: 30,
            summary,
            fallbackImageUrl: frameSource,
          });
          setLiveHazardsStored((n) => n + count);
          setSaveFeedback(
            `Captured road frame, detected ${count} hazard(s), and stored all to Hazard Inbox & Inspection History.`
          );
        }
      }
    } catch (err: unknown) {
      setAnalysisError(err instanceof Error ? err.message : 'Unable to complete AI scan.');
    } finally {
      setIsAnalyzing(false);
      setScanProgress(null);
    }
  };

  const scanFullRoadVideoAndStore = async () => {
    const videoEl = videoRef.current;
    if (!videoEl || !uploadedVideoUrl) {
      setAnalysisError('Upload an MP4/WebM road video first.');
      return;
    }
    if (videoEl.readyState < 1 || !Number.isFinite(videoEl.duration) || videoEl.duration <= 0) {
      setAnalysisError('Video metadata is still loading. Wait 1 second and try again.');
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);
    setSaveFeedback(null);
    videoEl.pause();

    try {
      const duration = videoEl.duration;
      const sampleCount = duration > 4 ? 4 : Math.max(1, Math.floor(duration));
      const timestamps = Array.from({ length: sampleCount }, (_, idx) =>
        Number((((idx + 0.5) / sampleCount) * duration).toFixed(2))
      );

      const allDetected: DetectedCandidate[] = [];
      const summaries: string[] = [];
      let lastFrame = '';

      for (let i = 0; i < timestamps.length; i++) {
        setScanProgress(`Scanning road video frame ${i + 1} of ${timestamps.length}...`);
        await new Promise<void>((resolve) => {
          const onSeeked = () => {
            videoEl.removeEventListener('seeked', onSeeked);
            resolve();
          };
          videoEl.addEventListener('seeked', onSeeked);
          videoEl.currentTime = timestamps[i];
        });

        const frameDataUrl = captureVideoElementFrame(videoEl);
        lastFrame = frameDataUrl;
        setPreviewImageUrl(frameDataUrl);

        const { summary, detected } = await analyzeSingleFrame(
          frameDataUrl,
          `${roadName} (t=${timestamps[i]}s)`
        );
        if (summary) summaries.push(summary);
        allDetected.push(...detected);
      }

      setCandidates(allDetected);
      setShowCapturedOverlayFrame(true);
      const combinedSummary =
        summaries[0] || `Full video road sweep analyzed ${timestamps.length} frames.`;
      setAiSummary(combinedSummary);

      if (allDetected.length === 0) {
        setSaveFeedback(
          `Scanned ${timestamps.length} video frames — no surface hazards detected along this segment.`
        );
      } else {
        setScanProgress(`Storing ${allDetected.length} detected road hazard(s) to Inbox...`);
        const count = await persistCandidatesToInbox(allDetected, {
          sourceType: 'Video Footage',
          framesAnalyzed: timestamps.length,
          durationSec: Math.round(duration),
          summary: `${combinedSummary} (${timestamps.length} video frames inspected)`,
          fallbackImageUrl: lastFrame,
        });
        setSaveFeedback(
          `Scanned ${timestamps.length} road video frames, detected ${count} hazard(s), and stored all to Hazard Inbox.`
        );
      }
    } catch (err: unknown) {
      setAnalysisError(err instanceof Error ? err.message : 'Road video sweep failed.');
    } finally {
      setIsAnalyzing(false);
      setScanProgress(null);
    }
  };

  const handleUseDeviceGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Browser geolocation not supported.');
      return;
    }
    setGpsStatus('Acquiring GPS fix...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(5)));
        setLng(Number(pos.coords.longitude.toFixed(5)));
        setGpsStatus('GPS coordinates tagged.');
      },
      () => {
        setGpsStatus('Location access blocked. Click the map picker to place a pin manually.');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const addManualCandidate = () => {
    const manual: DetectedCandidate = {
      tempId: `manual-${Date.now()}`,
      type: 'Pothole',
      severity: 'Medium',
      confidence: 100,
      description: inspectorNotes.trim() || 'Manual field hazard observation.',
      recommendedAction: 'Inspect roadway segment and schedule repair crew.',
      boundingBox: { x: 35, y: 52, width: 28, height: 24 },
      frameUrl: previewImageUrl,
      confirmed: true,
      dismissed: false,
    };
    setCandidates((prev) => [...prev, manual]);
    setEditingId(manual.tempId);
  };

  const activeCandidates = candidates.filter((c) => !c.dismissed);

  const handleSaveToInbox = async () => {
    const toSave = activeCandidates.filter((c) => c.confirmed);
    if (toSave.length === 0) {
      setAnalysisError('Confirm at least one detected or manual hazard before saving to Inbox.');
      return;
    }
    if (!previewImageUrl && !toSave.some((c) => c.frameUrl)) {
      setAnalysisError('Capture or scan a road frame first.');
      return;
    }

    setIsSaving(true);
    setAnalysisError(null);
    setSaveFeedback(null);

    try {
      const count = await persistCandidatesToInbox(toSave, {
        sourceType:
          sourceMode === 'upload' && uploadedVideoUrl
            ? 'Video Footage'
            : sourceMode === 'camera'
              ? 'Live Camera'
              : 'Road Frame',
        framesAnalyzed: sourceMode === 'upload' && uploadedVideoUrl ? 4 : 1,
        durationSec: sourceMode === 'upload' && uploadedVideoUrl ? 120 : 30,
        summary: aiSummary || `Logged ${toSave.length} hazard(s) along ${roadName}.`,
        fallbackImageUrl: previewImageUrl,
      });

      setSaveFeedback(`Saved ${count} hazard record(s) to Hazard Inbox & Inspection History.`);
    } catch (err: unknown) {
      setAnalysisError(err instanceof Error ? err.message : 'Unable to save to Inbox.');
    } finally {
      setIsSaving(false);
    }
  };

  const isLiveCameraStreamVisible = sourceMode === 'camera' && isCameraActive;
  const isUploadedVideoVisible = sourceMode === 'upload' && uploadedVideoUrl && !showCapturedOverlayFrame;
  const overlaysForViewport = isLiveCameraStreamVisible
    ? activeCandidates
    : !isUploadedVideoVisible && previewImageUrl
      ? activeCandidates.filter((c) => !c.frameUrl || c.frameUrl === previewImageUrl)
      : [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Start Capturing</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Detect road hazards directly from the live camera during capture, or scan uploaded MP4 videos and dashcam samples into your Inbox.
          </p>
        </div>

        {/* Source Mode Segmented Bar */}
        <div className="inline-flex items-center p-1 rounded-lg bg-[#141418] border border-zinc-800/80 self-start">
          <button
            type="button"
            onClick={() => handleModeSwitch('camera')}
            className={`h-8 px-3 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              sourceMode === 'camera' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Live Camera</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('upload')}
            className={`h-8 px-3 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              sourceMode === 'upload' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload MP4 / Photo</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('sample')}
            className={`h-8 px-3 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              sourceMode === 'sample' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Dashcam Samples</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Live Camera / Video Preview + Direct Bounding Boxes + Live Analysis */}
        <div className="lg:col-span-7 space-y-5">
          <div className="p-4 rounded-xl bg-[#111114] border border-zinc-800/80 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-white">Camera &amp; Footage Preview</span>
                {isLiveCameraStreamVisible && isLiveDetectEnabled && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-400">
                    <Radio className="w-3.5 h-3.5" />
                    <span>LIVE DETECTING · {liveFramesScanned} scans · {liveHazardsStored} stored</span>
                  </span>
                )}
                {showCapturedOverlayFrame && uploadedVideoUrl && (
                  <button
                    type="button"
                    onClick={() => setShowCapturedOverlayFrame(false)}
                    className="h-6 px-2 rounded bg-zinc-800 hover:bg-zinc-700 text-[11px] text-zinc-200 cursor-pointer"
                  >
                    Return to Video Player
                  </button>
                )}
              </div>

              {sourceMode === 'sample' && (
                <select
                  value={selectedSampleId}
                  onChange={(e) => handleSampleChange(e.target.value)}
                  className="h-8 px-2.5 rounded-md bg-[#09090b] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-blue-500"
                >
                  {SAMPLE_FEEDS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Viewport */}
            <div className="relative rounded-lg overflow-hidden border border-zinc-800 bg-black aspect-video flex items-center justify-center">
              {sourceMode === 'upload' && uploadedVideoUrl && (
                <video
                  ref={videoRef}
                  src={uploadedVideoUrl}
                  controls
                  playsInline
                  className={`w-full h-full object-contain ${showCapturedOverlayFrame ? 'hidden' : 'block'}`}
                />
              )}

              {sourceMode === 'camera' && isCameraActive && (
                <video
                  ref={liveVideoRef}
                  autoPlay
                  playsInline
                  muted
                  onLoadedData={() => {
                    if (isLiveDetectEnabled && !liveLoopBusyRef.current && liveFramesScanned === 0) {
                      void runLiveCameraTick();
                    }
                  }}
                  className="w-full h-full object-cover"
                />
              )}

              {sourceMode === 'camera' && !isCameraActive && (
                <div className="text-center p-6 space-y-3 max-w-md">
                  <Camera className="w-8 h-8 text-zinc-500 mx-auto" />
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    {cameraError || 'Allow camera access to start live road capture and automatic hazard detection.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium cursor-pointer"
                    >
                      Enable Live Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('upload')}
                      className="h-9 px-3.5 rounded-lg bg-[#16161a] hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer"
                    >
                      Upload Road Video
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('sample')}
                      className="h-9 px-3.5 rounded-lg bg-[#16161a] hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer"
                    >
                      Dashcam Samples
                    </button>
                  </div>
                </div>
              )}

              {sourceMode === 'upload' && !uploadedVideoUrl && !previewImageUrl && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-center p-8 space-y-2 cursor-pointer"
                >
                  <VideoIcon className="w-8 h-8 text-zinc-600 mx-auto" />
                  <div className="text-sm font-medium text-zinc-300">
                    Select MP4 road video or image frame
                  </div>
                  <div className="text-xs text-zinc-500">Supports MP4, WebM, MOV, JPG, PNG</div>
                </button>
              )}

              {!isLiveCameraStreamVisible && !isUploadedVideoVisible && previewImageUrl && (
                <img
                  src={previewImageUrl}
                  alt="Road inspection frame"
                  className="w-full h-full object-cover"
                />
              )}

              {/* Bounding box overlays drawn directly over LIVE camera stream or analyzed frame */}
              {overlaysForViewport.map((cand) => {
                const boxColor =
                  cand.severity === 'High'
                    ? 'border-red-500 bg-red-500/15'
                    : cand.severity === 'Medium'
                      ? 'border-amber-400 bg-amber-400/15'
                      : 'border-emerald-400 bg-emerald-400/15';
                const tagBg =
                  cand.severity === 'High'
                    ? 'bg-red-600'
                    : cand.severity === 'Medium'
                      ? 'bg-amber-600'
                      : 'bg-emerald-600';
                return (
                  <div
                    key={cand.tempId}
                    className={`absolute border-2 ${boxColor} pointer-events-none transition-all duration-300`}
                    style={{
                      left: `${cand.boundingBox.x}%`,
                      top: `${cand.boundingBox.y}%`,
                      width: `${cand.boundingBox.width}%`,
                      height: `${cand.boundingBox.height}%`,
                    }}
                  >
                    <span
                      className={`absolute -top-5 left-0 px-1.5 py-0.5 text-[10px] font-mono text-white whitespace-nowrap rounded-xs ${tagBg}`}
                    >
                      {cand.type} · {cand.severity} ({cand.confidence}%)
                    </span>
                  </div>
                );
              })}

              {/* Minimal live scan indicator corner overlay when camera is detecting */}
              {isLiveCameraStreamVisible && isAnalyzing && (
                <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-black/75 border border-zinc-700/80 text-[11px] font-mono text-zinc-200 flex items-center gap-1.5 pointer-events-none">
                  <Loader2 className="w-3 h-3 animate-spin text-blue-400" />
                  <span>{scanProgress || 'Analyzing live road frame...'}</span>
                </div>
              )}
            </div>

            {/* Capture & AI Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />

                {sourceMode === 'upload' && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-9 px-3 rounded-lg bg-[#16161a] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadedVideoUrl || previewImageUrl ? 'Replace File' : 'Choose MP4 / Photo'}</span>
                  </button>
                )}

                {sourceMode === 'camera' && isCameraActive && (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsLiveDetectEnabled((prev) => !prev)}
                      className={`h-9 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                        isLiveDetectEnabled
                          ? 'bg-emerald-950/60 border-emerald-700/80 text-emerald-200'
                          : 'bg-[#16161a] hover:bg-zinc-800 border-zinc-800 text-zinc-200'
                      }`}
                    >
                      {isLiveDetectEnabled ? (
                        <>
                          <Square className="w-3.5 h-3.5" />
                          <span>Pause Live AI Detection</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Resume Live AI Detection</span>
                        </>
                      )}
                    </button>

                    <label className="h-9 px-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-300 flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={autoStoreLiveToInbox}
                        onChange={(e) => setAutoStoreLiveToInbox(e.target.checked)}
                        className="accent-blue-600"
                      />
                      <span>Auto-Store to Inbox</span>
                    </label>

                    <button
                      type="button"
                      onClick={stopCamera}
                      className="h-9 px-3 rounded-lg bg-[#16161a] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-400 cursor-pointer"
                    >
                      Stop Camera
                    </button>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => void runAiRoadAnalysis(false)}
                  className="h-9 px-3.5 rounded-lg bg-[#16161a] hover:bg-zinc-800 disabled:opacity-50 border border-zinc-700 text-zinc-100 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                  <span>
                    {uploadedVideoUrl
                      ? 'Detect Frame'
                      : isCameraActive
                        ? 'Detect Now'
                        : 'Detect All Hazards'}
                  </span>
                </button>

                {sourceMode === 'upload' && uploadedVideoUrl ? (
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => void scanFullRoadVideoAndStore()}
                    className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{scanProgress || 'Scanning Video...'}</span>
                      </>
                    ) : (
                      <>
                        <Inbox className="w-3.5 h-3.5" />
                        <span>Scan Road Video &amp; Store to Inbox</span>
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => void runAiRoadAnalysis(true)}
                    className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{scanProgress || 'Analyzing...'}</span>
                      </>
                    ) : (
                      <>
                        <Inbox className="w-3.5 h-3.5" />
                        <span>Capture, Detect All &amp; Store to Inbox</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {analysisError && (
              <div className="p-3 rounded-lg bg-red-950/50 border border-red-800/70 text-xs text-red-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                <span>{analysisError}</span>
              </div>
            )}

            {aiSummary && (
              <div className="p-3 rounded-lg bg-[#09090b] border border-zinc-800/90 text-xs text-zinc-300">
                <span className="font-medium text-zinc-100">AI Surface Assessment: </span>
                {aiSummary}
              </div>
            )}
          </div>

          {/* Live Analysis (Categories) */}
          <div className="p-4 rounded-xl bg-[#111114] border border-zinc-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Live Analysis (Hazard Categories)</h2>
              <span className="text-xs font-mono text-zinc-500">
                {activeCandidates.length} detected
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ALL_CATEGORIES.map((category) => {
                const matches = activeCandidates.filter((c) => c.type === category);
                const topMatch = matches[0];
                return (
                  <div
                    key={category}
                    className="px-3.5 py-2.5 rounded-lg bg-[#09090b] border border-zinc-800/80 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-medium text-zinc-200">
                      {category}
                      {matches.length > 1 && (
                        <span className="ml-1.5 font-mono text-[11px] text-zinc-400">
                          ×{matches.length}
                        </span>
                      )}
                    </span>
                    {topMatch ? (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                          {topMatch.confidence}%
                        </span>
                        <SeverityIndicator severity={topMatch.severity} />
                      </div>
                    ) : (
                      <span className="text-xs text-zinc-600">Not detected</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Detected Hazards + Report Details & GPS Map Picker */}
        <div className="lg:col-span-5 space-y-5">
          {/* Detected Hazards Panel */}
          <div className="p-4 rounded-xl bg-[#111114] border border-zinc-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Detected Hazards ({activeCandidates.length})
              </h2>
              <button
                type="button"
                onClick={addManualCandidate}
                className="h-7 px-2.5 rounded bg-[#16161a] hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-300 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add Manual</span>
              </button>
            </div>

            {activeCandidates.length === 0 ? (
              <div className="p-5 rounded-lg bg-[#09090b] border border-zinc-800/70 text-center text-xs text-zinc-500">
                {isLiveCameraStreamVisible && isLiveDetectEnabled
                  ? 'Live camera is scanning road frames automatically for hazards...'
                  : 'Click "Detect All Hazards" or enable Live Camera Detection to classify road damage.'}
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {activeCandidates.map((cand) => {
                  const isEditing = editingId === cand.tempId;
                  return (
                    <div
                      key={cand.tempId}
                      onClick={() => {
                        if (cand.frameUrl && sourceMode !== 'camera') {
                          setPreviewImageUrl(cand.frameUrl);
                          setShowCapturedOverlayFrame(true);
                        }
                      }}
                      className={`p-3.5 rounded-lg border transition-colors cursor-pointer ${
                        cand.confirmed
                          ? 'bg-[#09090b] border-blue-500/40'
                          : 'bg-[#09090b] border-zinc-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-white flex items-center gap-2">
                            <span>{cand.type}</span>
                            <span className="text-xs font-mono tabular-nums text-zinc-400">
                              {cand.confidence}%
                            </span>
                          </div>
                          <p className="text-xs text-zinc-400 mt-1">{cand.description}</p>
                        </div>
                        <SeverityIndicator severity={cand.severity} />
                      </div>

                      {isEditing && (
                        <div
                          className="mt-3 pt-3 border-t border-zinc-800 grid grid-cols-2 gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div>
                            <label className="block text-[11px] text-zinc-500 mb-1">Type</label>
                            <select
                              value={cand.type}
                              onChange={(e) =>
                                setCandidates((prev) =>
                                  prev.map((c) =>
                                    c.tempId === cand.tempId
                                      ? { ...c, type: e.target.value as HazardType }
                                      : c
                                  )
                                )
                              }
                              className="w-full h-8 px-2 rounded bg-[#111114] border border-zinc-800 text-xs text-zinc-200"
                            >
                              {ALL_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] text-zinc-500 mb-1">Severity</label>
                            <select
                              value={cand.severity}
                              onChange={(e) =>
                                setCandidates((prev) =>
                                  prev.map((c) =>
                                    c.tempId === cand.tempId
                                      ? { ...c, severity: e.target.value as SeverityLevel }
                                      : c
                                  )
                                )
                              }
                              className="w-full h-8 px-2 rounded bg-[#111114] border border-zinc-800 text-xs text-zinc-200"
                            >
                              <option value="High">High</option>
                              <option value="Medium">Medium</option>
                              <option value="Low">Low</option>
                            </select>
                          </div>
                        </div>
                      )}

                      <div
                        className="mt-3 flex items-center justify-end gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setCandidates((prev) =>
                              prev.map((c) =>
                                c.tempId === cand.tempId ? { ...c, dismissed: true } : c
                              )
                            )
                          }
                          className="h-7 px-2.5 rounded text-[11px] text-zinc-400 hover:text-red-400 hover:bg-zinc-900 flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                          <span>Dismiss</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(isEditing ? null : cand.tempId)}
                          className="h-7 px-2.5 rounded bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-300 hover:text-white cursor-pointer"
                        >
                          {isEditing ? 'Done' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCandidates((prev) =>
                              prev.map((c) =>
                                c.tempId === cand.tempId ? { ...c, confirmed: !c.confirmed } : c
                              )
                            )
                          }
                          className={`h-7 px-2.5 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                            cand.confirmed
                              ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-300'
                              : 'bg-blue-600 text-white'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                          <span>{cand.confirmed ? 'Confirmed' : 'Confirm'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Report Details + GPS Location Tagging */}
          <div className="p-4 rounded-xl bg-[#111114] border border-zinc-800/80 space-y-4">
            <h2 className="text-sm font-semibold text-white">Report Details &amp; GPS Location</h2>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Road Name</label>
              <input
                type="text"
                value={roadName}
                onChange={(e) => setRoadName(e.target.value)}
                placeholder="Oakridge Ave & 4th St"
                className="w-full h-9 px-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-zinc-400">GPS Coordinates</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUseDeviceGps}
                    className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1 cursor-pointer"
                  >
                    <LocateFixed className="w-3 h-3" />
                    <span>Use Device GPS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMapPicker((prev) => !prev)}
                    className="text-[11px] text-zinc-300 hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <MapPin className="w-3 h-3" />
                    <span>{showMapPicker ? 'Hide Map Picker' : 'Pick on Map'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <span className="block text-[10px] text-zinc-500 mb-1">Latitude</span>
                  <input
                    type="number"
                    step="0.00001"
                    value={lat}
                    onChange={(e) => setLat(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs font-mono tabular-nums text-zinc-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <span className="block text-[10px] text-zinc-500 mb-1">Longitude</span>
                  <input
                    type="number"
                    step="0.00001"
                    value={lng}
                    onChange={(e) => setLng(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs font-mono tabular-nums text-zinc-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {gpsStatus && <p className="text-[11px] text-zinc-400">{gpsStatus}</p>}

              {showMapPicker && (
                <div className="pt-1 space-y-1.5">
                  <p className="text-[11px] text-zinc-400">
                    Click anywhere on the inbuilt map to set the exact hazard GPS pin:
                  </p>
                  <HazardGoogleMap
                    hazards={existingHazards}
                    pickerCoord={{ lat, lng }}
                    onPickCoordinate={(newLat, newLng) => {
                      setLat(newLat);
                      setLng(newLng);
                      setGpsStatus(`Map pin updated to ${newLat}, ${newLng}`);
                    }}
                    heightClassName="h-[220px]"
                    showInfoWindow={false}
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Inspector Notes</label>
              <textarea
                rows={3}
                value={inspectorNotes}
                onChange={(e) => setInspectorNotes(e.target.value)}
                placeholder="Describe lane impact, approximate dimensions, and traffic risk..."
                className="w-full p-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-blue-500 resize-none"
              />
            </div>

            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveToInbox}
              className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving to Inbox...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Confirmed to Inbox</span>
                </>
              )}
            </button>

            {saveFeedback && (
              <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-800/60 text-xs text-emerald-300 flex items-center justify-between gap-2">
                <span>{saveFeedback}</span>
                <button
                  type="button"
                  onClick={onNavigateToInbox}
                  className="underline font-medium text-emerald-200 hover:text-white shrink-0 cursor-pointer"
                >
                  Open Inbox
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
