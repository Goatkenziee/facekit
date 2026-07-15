import { Scan, Github, BookOpen } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { FaceDetectionPanel } from "@/features/face-detection/face-detection-panel";

const nav = [
  { label: "Face Detect", href: "/", icon: <Scan className="h-4 w-4" /> },
];

export default function Home() {
  return (
    <AppShell brand="FaceKit" active="/" nav={nav}>
      <PageHeader
        title="Face Detection"
        description="Upload a photo or use your camera to detect faces in real time — all processing happens in your browser."
      />
      <FaceDetectionPanel />
    </AppShell>
  );
}
