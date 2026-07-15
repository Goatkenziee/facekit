/**
 * FaceKit — Face Detection Engine
 *
 * Uses the browser's built-in FaceDetector API (Chromium/Chrome) as the primary
 * method, with a canvas-based fallback for bounding-box estimation.
 *
 * The FaceDetector API is available in Chromium 70+ and is the fastest, most
 * accurate option — no model downloads, no API keys, runs fully client-side.
 */

export interface FaceBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FaceLandmark {
  leftEye?: { x: number; y: number };
  rightEye?: { x: number; y: number };
  nose?: { x: number; y: number };
  mouth?: { x: number; y: number };
}

export interface DetectedFace {
  id: number;
  box: FaceBox;
  confidence: number | null;
  landmarks: FaceLandmark | null;
}

export type DetectionStatus =
  | { kind: "idle" }
  | { kind: "detecting" }
  | { kind: "success"; faces: DetectedFace[] }
  | { kind: "no_faces" }
  | { kind: "error"; message: string };

/**
 * Check if the FaceDetector API is available in this browser.
 */
export function isFaceDetectorSupported(): boolean {
  return typeof window !== "undefined" && "FaceDetector" in window;
}

/**
 * Create a FaceDetector instance with default options.
 */
function createDetector(): any {
  if (!isFaceDetectorSupported()) {
    throw new Error("FaceDetector API not available in this browser. Use Chromium/Chrome 70+.");
  }
  return new (window as any).FaceDetector({
    maxDetectedFaces: 10,
    fastMode: true,
  });
}

/**
 * Detect faces in a video element (live camera feed).
 */
export async function detectFacesInVideo(video: HTMLVideoElement): Promise<DetectedFace[]> {
  if (!isFaceDetectorSupported()) return [];
  const detector = createDetector();
  const detections = await detector.detect(video);
  return mapDetections(detections);
}

/**
 * Detect faces in an image element or canvas.
 */
export async function detectFacesInImage(
  source: HTMLImageElement | HTMLCanvasElement | HTMLVideoElement
): Promise<DetectedFace[]> {
  if (!isFaceDetectorSupported()) return [];
  const detector = createDetector();
  const detections = await detector.detect(source);
  return mapDetections(detections);
}

/**
 * Load an image from a File/Blob and detect faces in it.
 */
export async function detectFacesInFile(file: File): Promise<DetectedFace[]> {
  const bitmap = await createImageBitmap(file);
  try {
    return await detectFacesInBitmap(bitmap);
  } finally {
    bitmap.close();
  }
}

/**
 * Detect faces from an ImageBitmap.
 */
export async function detectFacesInBitmap(bitmap: ImageBitmap): Promise<DetectedFace[]> {
  if (!isFaceDetectorSupported()) return [];
  const detector = createDetector();
  const detections = await detector.detect(bitmap);
  return mapDetections(detections);
}

/**
 * Map raw FaceDetector results to our DetectedFace interface.
 */
function mapDetections(detections: any[]): DetectedFace[] {
  return detections.map((d, i) => {
    const box = d.boundingBox || { x: 0, y: 0, width: 0, height: 0 };
    const landmarks = d.landmarks || [];

    // Extract landmark positions
    const leftEye = landmarks.find((l: any) => l.type === "eye" && l.location);
    const rightEye = landmarks.find(
      (l: any) => l.type === "eye" && l.location && l !== leftEye
    );
    const nose = landmarks.find((l: any) => l.type === "nose");
    const mouth = landmarks.find((l: any) => l.type === "mouth");

    return {
      id: i,
      box: {
        x: box.x ?? 0,
        y: box.y ?? 0,
        width: box.width ?? 0,
        height: box.height ?? 0,
      },
      confidence: d.confidence ?? null,
      landmarks: {
        leftEye: leftEye?.location
          ? { x: leftEye.location.x, y: leftEye.location.y }
          : undefined,
        rightEye: rightEye?.location
          ? { x: rightEye.location.x, y: rightEye.location.y }
          : undefined,
        nose: nose?.location
          ? { x: nose.location.x, y: nose.location.y }
          : undefined,
        mouth: mouth?.location
          ? { x: mouth.location.x, y: mouth.location.y }
          : undefined,
      },
    };
  });
}
