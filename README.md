<div align="center">
  <img src="metadata/icon.png" width="100" alt="Mood Tracker Icon">
  <h1>Mood Tracker (Rabbit R1 Native App)</h1>
  <p>An adaptive, visually stunning mood tracking and reflection ritual natively designed for the unique 240x282px display of the Rabbit R1 device.</p>
</div>

---

## 📸 Screenshots & UI

<div align="center">
  <img src="metadata/readme_assets/dashboard.png" width="240" alt="Sleek Glassmorphic Dashboard Status Card">
  <img src="metadata/readme_assets/checkin.png" width="240" alt="Compact Native Check-in Form">
  <img src="metadata/readme_assets/assessment.png" width="240" alt="PHQ-9 Auto-Advance Assessment">
</div>

## ✨ Features

- **Smartwatch-Class Native UI**: The layout was radically redesigned specifically to fit natively within a tiny 240x282 display. Long assessment texts seamlessly scroll from the top down without cutting off or overlapping options.
- **Glassmorphism Status Card**: Replaced bulky dashboard graphs with a sleek, space-saving "Status Card". Your score perfectly blends with dynamic emojis (☀️, ⛅, 🌧️) and glows natively based on your check-in metric.
- **Auto-Advance Assessments**: Completing clinical reflections (PHQ-9 and GAD-7) is buttery smooth. Options seamlessly glow 300ms upon selection and instantly slide to the next question—no scrolling to "Next" buttons required!
- **Micro-Header Navigation**: Stripped out massive bottom-app bars in favor of a clean, invisible "Micro-Header" ensuring you gain back 25% of your screen space for essential content.
- **Buttery 60fps Performance**: Tuned the heavy real-time CSS backdrop blurs into baked flat alpha layers to relieve stress on the R1's processor, enabling extreme fluid animations.
- **Hardware Scroll Support**: Physical scroll-wheel integration completely respects overflowing text blocks FIRST before interacting with UI elements!

## 🚀 Installation (Try it now on your R1!)

You can instantly deploy Mood Tracker to your Rabbit R1 via the Vision webview by scanning the V7 Cache-Busting QR code below.

<div align="center">
  <h3>Scan to Install</h3>
  <img src="metadata/readme_assets/qr_code.png" width="300" alt="Mood Tracker V7 App Installation QR Code">
  <p><i>Point your R1 camera here to instantly boot into the native app!</i></p>
</div>

### Manual Injection (Advanced)

If you are a developer using the raw Web UI injection pipeline, copy/paste this JSON payload string directly:
```text
eyJ0aXRsZSI6Ik1vb2QgVHJhY2tlciAoVjcpIiwidXJsIjoiaHR0cHM6Ly9iYWRyYXp6YW05LmdpdGh1Yi5pby9yMS1hcHBzL3NlbnRpbmVsLW1vb2Qtcml0dWFsL2FwcHMvYXBwL2Rpc3QvaW5kZXguaHRtbD92PTciLCJkZXNjcmlwdGlvbiI6IkRlZXAgUG9saXNoICYgUmVicmFuZCIsImljb25VcmwiOiJodHRwczovL2JhZHJhenphbTkuZ2l0aHViLmlvL3IxLWFwcHMvc2VudGluZWwtbW9vZC1yaXR1YWwvbWV0YWRhdGEvaWNvbi5wbmciLCJ0aGVtZUNvbG9yIjoiIzZDNTRBNyJ9
```

## 🧠 Why we built this
Traditional web-apps fail horribly on the Rabbit R1. The screen is essentially the size of a smartwatch, yet browser viewports pretend it's a mobile phone. 

We completely stripped back the CSS paradigm. We utilized Flex-Start flows, aggressive font compacting, and Auto-Advance logic to prove that high-fidelity wellness applications can run gorgeously on AI hardware.

## 🛠️ Tech Stack & Local Dev
- **Vite & Vanilla JS**: Blazing fast, ultra-lightweight. No React/Vue overhead burning CPU cycles on the R1.
- **CSS3 Variables**: Fully baked-in design system supporting seamless Light/Dark/High-Contrast mode switching.
- **Persistent LocalStorage Fallback**: Hand-written base-64 encoding logic to bypass cross-origin Web View limitations so your data *actually saves*.

To run locally and contribute:
```bash
git clone https://github.com/badrazzam9/r1-apps.git
cd r1-apps/sentinel-mood-ritual/apps/app
npm install
npm run dev
```
