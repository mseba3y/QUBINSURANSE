# QUBI Insurance System (نظام التأمين الموحد)

Unified Qatari Insurance Bureau management system built with React, TypeScript, Vite, Express, Tailwind CSS, and Firebase (Firestore + Authentication).

## Key Features
- **QUBI Attendance Register (`سجل الحضور — المكتب الموحد القطري للتأمين`)**: Real-time daily check-in/out, shift tracking, automatic late minutes & working hours calculation, monthly summary, Excel export, official PDF printing, and Firebase Firestore cloud sync.
- **Financial & Daily Closing Modules**: Safe management, excess custody ledger, daily closing forms, bank deposits, vouchers, receipts, and cancelled/Masaar documents logs.
- **HR & Operations**: Employee directory, monthly shift schedule, performance analytics, appraisals, and central document archive.
- **Team Hub & AI Tools**: Internal messaging, smart email generator, smart auditor, attendance analyzer, and document scanner powered via a secure Express proxy.

## نشر الرابط على GitHub Pages (بدون شاشة بيضاء)
1. ارفع المشروع إلى مستودع GitHub (يُفضّل الربط المباشر حتى تُرفع ملفات `.github` و`.gitignore` كاملة).
2. افتح المستودع على GitHub → **Settings** → **Pages**.
3. من خانة **Source** اختر **GitHub Actions** (وليس *Deploy from a branch* لأن المشروع يحتاج بناء Vite أولاً).
4. سيتم تشغيل ملف `.github/workflows/deploy-pages.yml` تلقائياً ونشر رابط شغّال تماماً.

## Environment Variables (للخادم المحلي أو الاستضافة الكاملة)
Copy `.env.example` to `.env` and fill in the required keys:

```env
GEMINI_API_KEY=your_gemini_api_key
API_KEY=your_gemini_api_key
PORT=3000

# Optional (only if enabling Supabase)
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

## Local Development

```bash
npm install
npm run dev
```

The app runs on `http://localhost:3000`.

## Build & Production

```bash
# Full-stack build (client + Express server)
npm run build
npm start

# Static SPA build (GitHub Pages / Netlify / Vercel)
npm run build:netlify
```

## Desktop App (Electron)
A GitHub Actions workflow is included at `.github/workflows/build.yml` to build the Windows `.exe` installer on pushes to `main`.
