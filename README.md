# 📦 JE — Order Tracking (Frontend)

<p align="center">
  <img src="public/logo.svg" alt="JE Logo" width="280"/>
</p>

The official web frontend for the **JE** real-time order tracking and logistics platform. Built with **React 19**, **TypeScript**, **Vite**, and **Tailwind CSS**.

---

## 🌟 Portals & Features

- 👤 **Customer tracking (`/track`, `/track/:trackingNumber`)** — no login
  - Shareable link per order, progress stepper, colour-coded status, estimated delivery (flags late orders).
  - Full tracking history with locations; refreshes itself every 30 s while the parcel is moving.
  - Copy / native share buttons and a "recent searches" list.
  - Privacy: customer phone and email are never shown publicly.
- 🏢 **Organization dashboard (`/org`)**
  - Live stats (total, in progress, out for delivery, delivered this week, running late).
  - Search, status filter chips with counts, sorting, CSV export.
  - Create, edit and delete orders (phone, email, ETA, description).
  - One dialog to post a timeline update **and** change status, with suggested messages.
  - Copy tracking link / open public page per order.
- 🔑 **Super admin (`/admin`)**
  - Platform stats and an orders-by-status breakdown.
  - Create, edit and delete organizations (shows order counts), reset passwords with a generator.
  - All orders across organizations with search, status / organization filters and CSV export.
- 🔐 **Accounts** — change your own password, automatic sign-out when the session expires, role-aware redirects.
- 📱 Responsive on phones; toasts, confirm dialogs, keyboard (Esc) friendly modals.

---

## 🛠 Tech Stack

- **Framework**: React 19 + TypeScript
- **Bundler & Dev Server**: Vite
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`)
- **Data fetching**: TanStack Query
- **Icons**: Lucide React
- **HTTP Client**: Axios with JWT interceptors
- **Routing**: React Router v7

---

## 🚀 Getting Started

### 1. Prerequisites
- [Node.js](https://nodejs.org/) 20.19+ or 22.12+ (required by Vite 8)
- Running instance of [je-tracking-backend](https://github.com/jackoupelayyan/je-tracking-backend) (defaults to `http://localhost:8080`)

### 2. Installation
```bash
git clone https://github.com/jackoupelayyan/je-tracking-frontend.git
cd je-tracking-frontend
npm install
```

### 3. Development Server
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173). The dev server listens on all interfaces, so other devices on your network can open `http://<your-computer-ip>:5173` too.

> Requests to `/api/*` are proxied to `http://localhost:8080`. Point them elsewhere with `API_URL=http://host:port npm run dev`.

### 4. Production Build
```bash
npm run build
npm run preview   # serves dist/ on port 4173, with the same /api proxy
```
To serve `dist/` from another host, either proxy `/api` to the backend or build with `VITE_API_URL=https://api.example.com/api npm run build` (and add that site to the backend's `CORS_ALLOWED_ORIGINS`).

---

## 🔗 Route Map

| Path | Purpose |
|------|---------|
| `/track` | Public tracking lookup form |
| `/track/:trackingNumber` | Public order timeline & live details |
| `/login` | Unified staff login (redirects by role) |
| `/org` | Organization shipment management |
| `/admin` | Super Admin platform control panel |

---

## 📡 Backend Repository

The Kotlin + Spring Boot API for this frontend is located at:
👉 **[je-tracking-backend](https://github.com/jackoupelayyan/je-tracking-backend)**
