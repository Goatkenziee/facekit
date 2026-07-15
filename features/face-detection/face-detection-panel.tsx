"use client";

import * as React from "react";
import { Camera, Upload, RefreshCw, AlertTriangle, CheckCircle, Scan, ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import {
  detectFacesInVideo,
  detectFacesInFile,
  isFaceDetectorSupported,
  type DetectedFace,
  type DetectionStatus,
} from "./face-detector";

const FACE_COLORS = [
  "rgba(16, 185, 129, 0.85)",  // emerald
  "rgba(59, 130, 246, 0.85)",  // blue
  "rgba(168, 85, 247, 0.85)",  // purple
  "rgba(245, 158, 11, 0.85)",  // amber
  "rgba(239, 68, 68, 0.85)",   // red
  "rgba(6, 182, 212, 0.85)",   // cyan
];

type InputMode = "upload" | "camera";

export function FaceDetectionPanel() {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const imgRef = React.useRef<HTMLImageElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const animFrameRef = React.useRef<number>(0);

  const [status, setStatus] = React.useState<DetectionStatus>({ kind: "idle" });
  const [faces, setFaces] = React.useState<DetectedFace[]>([]);
  const [mode, setMode] = React.useState<InputMode>("upload");
  const [cameraActive, setCameraActive] = React.useState(false);
  const [imageUrl, setImageUrl] = React.useState<string | null>(null);
  const [supported] = React.useState(isFaceDetectorSupported);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      stopCamera();
      cancelAnimationFrame(animFrameRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  async function startCamera() {
    stopCamera();
    setImageUrl(null);
    setFaces([]);
    setStatus({ kind: "idle" });

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
      setMode("camera");
    } catch (err: any) {
      setStatus({
        kind: "error",
        message: `Camera access denied: ${err.message || "Permission required"}`,
      });
    }
  }

  // Continuous face detection loop when camera is active
  React.useEffect(() => {
    if (!cameraActive || !videoRef.current) return;

    let running = true;
    async function loop() {
      const video = videoRef.current;
      if (!video || video.readyState < 2) {
        animFrameRef.current = requestAnimationFrame(loop);
        return;
      }

      try {
        const detected = await detectFacesInVideo(video);
        setFaces(detected);
        if (detected.length > 0) {
          setStatus({ kind: "success", faces: detected });
        }
        drawOverlay(detected, video.videoWidth, video.videoHeight);
      } catch {
        // silent — retry next frame
      }

      if (running) {
        animFrameRef.current = requestAnimationFrame(loop);
      }
    }
    loop();

    return () => {
      running = false;
      cancelAnimationFrame(animFrameRef.current);
    };
  }, [cameraActive]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    stopCamera();
    setFaces([]);
    setStatus({ kind: "detecting" });

    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setMode("upload");

    try {
      const detected = await detectFacesInFile(file);
      setFaces(detected);
      if (detected.length > 0) {
        setStatus({ kind: "success", faces: detected });
      } else {
        setStatus({ kind: "no_faces" });
      }
    } catch (err: any) {
      setStatus({
        kind: "error",
        message: `Detection failed: ${err.message || "Unknown error"}`,
      });
    }
  }

  function drawOverlay(detected: DetectedFace[], vw: number, vh: number) {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Match canvas size to video/image display size
    const parent = canvas.parentElement;
    if (!parent) return;
    const displayW = parent.clientWidth;
    const displayH = Math.min(parent.clientHeight, vh * (displayW / vw));

    canvas.width = displayW;
    canvas.height = displayH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const scaleX = displayW / vw;
    const scaleY = displayH / vh;

    detected.forEach((face, i) => {
      const color = FACE_COLORS[i % FACE_COLORS.length];
      const x = face.box.x * scaleX;
      const y = face.box.y * scaleY;
      const w = face.box.width * scaleX;
      const h = face.box.height * scaleY;

      // Bounding box
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);

      // Corner accents
      const cornerLen = 12;
      ctx.lineWidth = 4;
      ctx.strokeStyle = color;
      // top-left
      ctx.beginPath(); ctx.moveTo(x, y + cornerLen); ctx.lineTo(x, y); ctx.lineTo(x + cornerLen, y); ctx.stroke();
      // top-right
      ctx.beginPath(); ctx.moveTo(x + w - cornerLen, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + cornerLen); ctx.stroke();
      // bottom-left
      ctx.beginPath(); ctx.moveTo(x, y + h - cornerLen); ctx.lineTo(x, y + h); ctx.lineTo(x + cornerLen, y + h); ctx.stroke();
      // bottom-right
      ctx.beginPath(); ctx.moveTo(x + w - cornerLen, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - cornerLen); ctx.stroke();

      // Label with confidence
      const label = face.confidence !== null ? `${(face.confidence * 100).toFixed(0)}%` : `Face ${i + 1}`;
      ctx.font = "500 12px ui-sans-serif, system-ui, sans-serif";
      const textW = ctx.measureText(label).width;
      ctx.fillStyle = color;
      ctx.fillRect(x, y - 22, textW + 10, 20);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, x + 5, y - 8);

      // Landmarks
      if (face.landmarks) {
        ctx.fillStyle = "#fff";
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        const drawPoint = (p?: { x: number; y: number }) => {
          if (!p) return;
          const px = p.x * scaleX;
          const py = p.y * scaleY;
          ctx.beginPath();
          ctx.arc(px, py, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        };
        drawPoint(face.landmarks.leftEye);
        drawPoint(face.landmarks.rightEye);
        drawPoint(face.landmarks.nose);
        drawPoint(face.landmarks.mouth);
      }
    });
  }

  // Redraw overlay when image loads
  React.useEffect(() => {
    if (mode === "upload" && imgRef.current && imageUrl) {
      const img = imgRef.current;
      const draw = () => {
        drawOverlay(faces, img.naturalWidth, img.naturalHeight);
      };
      img.onload = draw;
      if (img.complete) draw();
    }
  }, [faces, mode, imageUrl]);

  function resetAll() {
    stopCamera();
    setImageUrl(null);
    setFaces([]);
    setStatus({ kind: "idle" });
    if (canvasRef.current) {
      canvasRef.current.getContext("2d")?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  }

  return (
    <div className="space-y-6">
      {/* Browser support warning */}
      {!supported && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex items-center gap-3 p-4">
            <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" />
            <div>
              <p className="font-medium text-sm">FaceDetector API not available</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                FaceKit requires Chromium/Chrome 70+. Try opening this page in Google Chrome.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={startCamera} disabled={!supported || cameraActive} variant={cameraActive ? "default" : "outline"}>
          <Camera className="mr-2 h-4 w-4" />
          {cameraActive ? "Camera active" : "Use camera"}
        </Button>

        <label className="inline-flex cursor-pointer">
          <span className={cn(
            "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all text-sm h-10 px-5",
            "border border-border bg-transparent hover:bg-muted",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            !supported && "pointer-events-none opacity-50"
          )}>
            <Upload className="h-4 w-4" />
            Upload image
          </span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileUpload}
            disabled={!supported}
          />
        </label>

        {(cameraActive || imageUrl) && (
          <Button variant="ghost" onClick={resetAll}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Reset
          </Button>
        )}
      </div>

      {/* Detection viewport */}
      <div className="relative overflow-hidden rounded-xl border border-border bg-muted/30">
        {/* Video (camera mode) */}
        {cameraActive && (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="block w-full max-h-[480px] object-contain"
          />
        )}

        {/* Uploaded image */}
        {mode === "upload" && imageUrl && (
          <img
            ref={imgRef}
            src={imageUrl}
            alt="Uploaded for face detection"
            className="block w-full max-h-[600px] object-contain"
          />
        )}

        {/* Empty state */}
        {!cameraActive && !imageUrl && (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <Scan className="h-12 w-12 text-muted-foreground/40 mb-4" />
            <p className="text-lg font-medium text-muted-foreground">No image yet</p>
            <p className="text-sm text-muted-foreground/60 mt-1 max-w-xs">
              Upload a photo or enable your camera to start detecting faces.
            </p>
          </div>
        )}

        {/* Overlay canvas (always on top) */}
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 w-full h-full"
        />
      </div>

      {/* Status & results */}
      <div className="flex flex-wrap items-center gap-3">
        {status.kind === "detecting" && (
          <Badge tone="default" className="flex items-center gap-1.5 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
            <Spinner className="h-3 w-3" />
            Detecting…
          </Badge>
        )}
        {status.kind === "success" && (
          <Badge tone="success" className="flex items-center gap-1.5">
            <CheckCircle className="h-3.5 w-3.5" />
            {faces.length} {faces.length === 1 ? "face" : "faces"} detected
          </Badge>
        )}
        {status.kind === "no_faces" && (
          <Badge tone="warning" className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5" />
            No faces found
          </Badge>
        )}
        {status.kind === "error" && (
          <Badge tone="destructive" className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5" />
            {status.message}
          </Badge>
        )}
      </div>

      {/* Face details table */}
      {faces.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ImageIcon className="h-4 w-4" />
              Detection details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {faces.map((face) => (
                <div
                  key={face.id}
                  className="flex items-center justify-between px-5 py-3 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="inline-block h-3 w-3 rounded-full"
                      style={{ backgroundColor: FACE_COLORS[face.id % FACE_COLORS.length] }}
                    />
                    <span className="font-medium">Face {face.id + 1}</span>
                  </div>
                  <div className="flex items-center gap-4 text-muted-foreground">
                    {face.confidence !== null && (
                      <span className="tabular-nums">
                        Confidence: {(face.confidence * 100).toFixed(1)}%
                      </span>
                    )}
                    <span className="tabular-nums">
                      {face.box.width.toFixed(0)}×{face.box.height.toFixed(0)}px
                    </span>
                    {face.landmarks && (
                      <span className="text-xs">
                        {[
                          face.landmarks.leftEye && "L",
                          face.landmarks.rightEye && "R",
                          face.landmarks.nose && "N",
                          face.landmarks.mouth && "M",
                        ]
                          .filter(Boolean)
                          .join(" · ")}{" "}
                        landmarks
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
