# Design direction (unique to THIS build — follow it)

- Product: **FaceKit** — a client-side face detection app.
- Palette: **deep emerald** — already applied to the design tokens in app/globals.css. Refine it toward the product; do not revert to neutral.
- Personality: confident, technical, clean. Generous whitespace.
- Layout direction: centered detection viewport with controls above and results below.
- Core mechanic: upload image or use camera → detect faces via browser's built-in FaceDetector API → show bounding boxes with confidence scores and landmarks.
- All processing is client-side (no server uploads, no API keys needed).
- Corner radius: 0.625rem across the system.

These were chosen for this specific product so it never looks like another build.
Push further in this direction — bespoke copy, product-specific imagery/data,
section rhythms that fit THIS product. Never ship template demo content.
