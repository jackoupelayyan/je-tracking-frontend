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
- 🏢 **Company dashboard (`/org`)** — every employee signs in with their own account
  - **Roles:** *Admin* (everything + team & company settings), *Dispatcher* (create, edit, assign orders), *Driver* ("My deliveries": only orders assigned to them).
  - **Orders:** live stats (incl. unassigned, running late), search, status chips, filter by assignee, sorting, CSV export, create/edit/delete, quick-assign from the card, one dialog to post an update and change status.
  - **Internal notes:** company-only notes on an order; customers never see them or employee names.
  - **Team → People:** add employees with a role and a generated temporary password (as many admins as you like), edit, change role, deactivate (signs them out immediately), reset passwords, remove; per-person stats, teams and last sign-in; message them or jump to their orders.
  - **Team → Teams:** create teams (regions, shifts…), pick members, see active orders; give orders to a team and filter by team.
  - **Overview:** greeting, KPIs with count-up (active orders, delivered, average delivery time, on-time rate), animated orders-per-day chart (7 / 14 / 30 days), status donut, top drivers, teams and latest activity; a callout for orders without a driver.
  - **Chat:** *General*, *Announcements* (admins post), team channels, custom **groups** and **direct messages**. **Polls**, emoji **reactions**, **replies**, **edit / delete**, **pins**, **@mentions** with suggestions, tracking numbers become links. New messages, edits, votes and reactions show up within ~3 s; unread badges; works on phones.
  - **Notifications bell:** assigned orders, mentions, announcements and group invites; click to jump there.
  - **Activity:** who did what on which order, grouped by day.
  - **Company:** name, contact email, phone and address (admins edit, others view).
- 🔑 **Super admin (`/admin`)**
  - Platform stats and an orders-by-status breakdown.
  - Create companies together with their first admin account; edit and delete them.
  - **Company settings:** suspend / reactivate a company, set an employee limit, and switch features on or off (chat, announcements, polls, teams, internal notes, analytics, CSV export). Switched-off features disappear from that company's app.
  - See each company's employees, add another admin, reset passwords, deactivate or reactivate accounts.
  - All orders across companies with search, status / company filters and CSV export.
- 🔐 **Accounts** — edit your own profile and password, automatic sign-out when the session expires or the account is deactivated, role-aware redirects.
- ✨ **Look & feel — dark glassmorphism:**
  - Near-black navy base with three large blurred glows (violet, teal, magenta) that drift slowly and glide to new spots on every page change.
  - Glass panels (gradient fill, 24px backdrop blur, hairline border with a bright top edge), Inter, tabular numbers.
  - Floating glass sidebar with a glowing pill that slides to the active link, order search (Ctrl/⌘+K), badges and the user card. It can be shrunk to an icon rail or hidden and shown again (buttons at its top, or Ctrl/⌘+B); the choice is remembered; top bar with title, live "things need you today" subtitle, date range, theme switcher, notifications and avatar.
  - **Bento layouts** per page, all from real data: stat cards with % change and sparklines (where a history exists), an area chart that draws in, a progress ring that sweeps, bars that grow, progress rows.
  - **Page transitions (GSAP + Flip):** panels stay mounted across pages; old content fades out (0.15s), the empty glass panels glide and resize to the new layout (0.6s, power3.inOut, stagger 0.02s — width/height, so corners and text never stretch), extra panels fade and scale in/out, and new content rises in (stagger 0.04s). Clicking quickly finishes the running transition cleanly and starts the next; it never freezes. Reduced motion → simple fade.
  - **Five themes** (Violet, Ocean, Emerald, Sunset, Mono) via CSS variables, remembered per browser. Existing Tailwind colours are mapped to the theme, so every screen (forms, dialogs, chat) follows it.
  - Desktop 12-column grid, tablets 2 columns, phones 1 column with a slide-out menu; lighter blur on phones and slow devices; visible keyboard focus.

> Animation code: `src/components/BentoStage.tsx` (Flip transitions), `src/components/glass/charts.tsx` (numbers, charts, ring, bars), `src/components/GlowBackground.tsx`; themes in `src/index.css` and `src/lib/theme.tsx`.

---

## 🛠 Tech Stack

- **Framework**: React 19 + TypeScript
- **Bundler & Dev Server**: Vite
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`), CSS-variable themes
- **Animation**: GSAP 3 + Flip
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

## 🎨 JE Tracking Design (component library)

All reusable components are exported from **`src/design`**:

```tsx
import { Button, Field, Input, GlassPanel, StatPanel, AreaChart, BentoStage, useToast } from './design'
```

- **Live gallery:** `npm run dev`, then open <http://localhost:5173/design> (development only).
- **Guide:** [`src/design/README.md`](src/design/README.md) — every component, when to use it, and copy-paste examples.

---

## 🔗 Route Map

| Path | Purpose |
|------|---------|
| `/track` | Public tracking lookup form |
| `/track/:trackingNumber` | Public order timeline & live details |
| `/login` | Unified staff login (redirects by role) |
| `/org` | Company dashboard (`?tab=orders\|team\|chat\|activity\|company`) |
| `/admin` | Super Admin platform control panel |
| `/design` | Component gallery (development only) |

---

## 📡 Backend Repository

The Kotlin + Spring Boot API for this frontend is located at:
👉 **[je-tracking-backend](https://github.com/jackoupelayyan/je-tracking-backend)**
