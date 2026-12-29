# Safar Saathi — Karachi Ration Relief MVP

A hackathon MVP helping NGOs and welfare organizations in Karachi manage family ration requests, prioritize households transparently, optimize delivery routes, and monitor ration package inventory.

> **Demonstration Data Notice:** All family records, phone numbers, hub addresses, and Karachi coordinates included in this MVP are synthetic demonstration data. No real beneficiary information is stored or displayed.

## Tech Stack
- **Next.js 15 (App Router)** + **React 19** + **TypeScript**
- **Tailwind CSS v4**
- **Leaflet** + **OpenStreetMap** (interactive Karachi delivery map)
- **Recharts** (priority, delivery, area, and distance-savings charts)
- **LocalStorage** (client-side persistence with reset option)

## Pages & Features
1. **Dashboard (`/`)**: KPI overview, priority distribution bar chart, delivery status donut chart, recent requests table with quick delivery action, and top priority active cases.
2. **Ration Requests (`/requests`)**: Add/edit/delete family requests, full form validation, search, and filters by status, urgency, and Karachi area.
3. **Smart Prioritization (`/prioritization`)**: Transparent rule-based heuristic scoring (0–100) using **Urgency**, **Family Size**, and **Waiting Time**, with live weight sliders and plain-English explanations. *Explicitly not a trained ML model.*
4. **Route Optimization (`/routes`)**: Select a relief hub and pending delivery stops, then sequence them using a **Nearest-Neighbor heuristic** with **Haversine distance** calculations. Compares original vs. optimized order, estimated distance saved, and estimated time savings.
5. **Delivery Map (`/map`)**: Interactive Karachi map powered by Leaflet + OpenStreetMap displaying hub markers, numbered optimized stops, optional original route comparison polyline, popups, and click-to-focus stop list.
6. **Inventory (`/inventory`)**: Tracks total received, distributed, and remaining ration packages. Automatically deducts stock when deliveries are marked Completed, blocks negative balances, supports restocks/reconciliations, and logs every movement.
7. **Analytics (`/analytics`)**: Requests by Karachi area, completed vs. pending deliveries, priority distribution, estimated distance & fuel savings, and one-click CSV report export.

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Use **Reset Demo Data** in the sidebar footer anytime to restore the original 14 Karachi demo requests and initial inventory balance.

## Build & Typecheck

```bash
npm run typecheck
npm run build
npm run start
```
