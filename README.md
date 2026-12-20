# DueRight — Smart Collections Prototype for Indian MSMEs

Client-side React + TypeScript SPA prototype built for the **Build to Lead Challenge 2026–27** (BIMTECH, Fintech & Digital Payments track) addressing *"Smart collections for small businesses"*.

> **Disclaimer:** Prototype. Messaging and payments are simulated. Demo data. Not legal or tax advice.

## Key Capabilities

- **Deterministic Late-Payment Risk Engine (`src/lib/risk.ts`)**: 0–100 score combining past delay, late-invoice share (with Bayesian shrinkage for thin buyer histories), invoice-size ratio, and days-from-due, plus plain-English reason codes and interactive what-if sliders.
- **Compliance-Gated Statutory Follow-Up (`src/lib/gates.ts`, `src/lib/messages.ts`)**:
  - 5-gate eligibility check for MSMED Act delayed-payment protection (Micro/Small tier, Manufacturing/Service activity excluding traders, Udyam date before supply, Section 15 due date passed, no open written objection).
  - WhatsApp previews stay strictly factual (Meta Utility-safe) with mandatory `Reply STOP...` footer and opt-out enforcement.
  - Email previews conditionally include MSMED Section 16 interest (`3 × RBI Bank Rate`) and Income-tax Act 2025 Section 37(2)(g) / Form No. 26 notes only when all 5 gates and underlying facts are verified.
- **Rail-Aware Buyer Payment Micro-Page (`#/pay/:invoiceId`)**: Zero-login single-column flow with live UPI QR (`qrcode.react`) up to ₹1,00,000, ₹2,000 gallery QR-share warning, NEFT/RTGS virtual account routing above ₹1,00,000, and simulated Pay, Promise-to-Pay (PTP), and Dispute-hold actions.
- **CSV Import & Working-Capital ROI Calculator**: Client-side CSV validation (PapaParse, UTF-8 BOM safe, 1 MB / 500-row cap) and interactive 5/10/15-day DSO reduction ROI modeling.
- **Fact Register (`src/data/facts.json`)**: Every regulatory number, rate, and limit is centralized with provenance status (`primary`, `secondary`, `unverified`).

## Tech Stack

- React 18.3.1, TypeScript, Vite, Tailwind CSS 3.4
- Recharts 2, PapaParse, `qrcode.react`, `lucide-react`, `react-router-dom` 6 (`HashRouter`)
- Vitest (49 unit tests across 11 suites)

## Local Development

```bash
npm install
npm run dev