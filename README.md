# VMRK-Khalane — Medical Camp Management System

A simple, high-contrast, easy-to-use Medical Camp portal built for **VMRK-Khalane** using **Node.js, Express, MongoDB, and React**.

## Features

1. **Patient Registration (`registration` & `admin`)**
   - Captures **First Name**, **Middle Name**, **Last Name**, **Age (0–120)**, **Weight (0–120 kg)** with slider & +/- buttons, and **Health Issue** (with quick-tap buttons).
   - Automatically records **Registration Time** inside the selected camp.
   - Select **Doctor No. (`D1, D2, D3...`)** to assign both a camp-wide **Main List No.** (e.g. `#101`) and a per-doctor **Doctor Queue No.** (e.g. `D2 #45`).
   - Displays both the **Main List** and **doctor-wise queues** live, plus a printable token slip.

2. **Doctor Consultation (`doctor` & `admin`)**
   - Doctor logs in, selects/views their station (`D1`, `D2`, ...), sees the current waiting patient at the top of their queue.
   - Adds **Disease / Diagnosis** and **Suggested Medicine** (with quick-tap helpers).
   - Clicking **DONE — SAVE & CALL NEXT PATIENT** saves the consultation and automatically renders the next patient from that doctor's queue.

3. **Admin Control & Reports (`admin`)**
   - **Camp Management**: Create, edit, and delete camps with Location, Date, Number of Doctors (`1–20`), optional doctor names, and camp notes.
   - **Camp-wise Analytics & Export**: View total, waiting, and checked patient counts per camp and per doctor; view searchable patient lists; download **CSV/Excel** or **Print / Save PDF** with **Camp Details on Heading**.
   - **Role-Based User Management**: Create and delete username/password accounts for `registration`, `doctor`, and `admin`, and reset passwords.

---

## Quick Start (Local)

### Prerequisites
- Node.js 20+
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI in `.env`)

### Install, Build & Run
```bash
npm install
npm run build
npm run seed   # optional: seeds demo admin, reg1, doc1, doc2, and a sample camp
npm start
```
Open: `http://localhost:5000`

### Default Seeded Accounts
- **Admin**: `admin` / `admin123`
- **Registration**: `reg1` / `reg123`
- **Doctor 1**: `doc1` / `doc123`
- **Doctor 2**: `doc2` / `doc123`

> Change `DEFAULT_ADMIN_PASS` and `JWT_SECRET` in `.env` before deploying publicly.

---

## Easy Deployment Options

### Option 1: Docker Compose (Recommended for VPS / Local Server)
```bash
docker compose up -d --build
```
This launches both MongoDB and the VMRK-Khalane server on port `5000`.

### Option 2: Render / Railway / Fly.io + MongoDB Atlas
1. Set environment variables:
   - `MONGODB_URI`: your MongoDB Atlas connection string
   - `JWT_SECRET`: a long random secret string
   - `DEFAULT_ADMIN_USER`: `admin`
   - `DEFAULT_ADMIN_PASS`: your secure password
   - `NODE_ENV`: `production`
2. Build Command: `npm install && npm run build`
3. Start Command: `npm start`
