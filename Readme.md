# Rove Diagnostics: Effortless Device Repair Booking

Rove Diagnostics is a premium, full-stack repair-booking web application that turns a confusing customer journey into a highly clear, trustworthy, and pleasant experience. Built with **Next.js 14 (App Router)**, **Prisma ORM**, **SQLite/PostgreSQL**, and **Tailwind CSS**, it integrates an **Agentic AI pre-diagnosis helper** (powered by **Groq Cloud / Llama 3**) to automate triaging and accelerate repair turnaround.

---

## 🚀 Getting Started (Commands)

### 1. Prerequisites
Ensure you have **Node.js v18.17+** or **v20+** installed.

### 2. Environment Setup
Create a `.env` file in the root directory (or copy `.env.example`):
```bash
cp .env.example .env
```
*Note: If `GROQ_API_KEY` is not provided, the application automatically runs in a high-fidelity **AI Fallback Mode** with pre-configured mock diagnostics, meaning the application is 100% testable out-of-the-box!*

### 3. Installation
Install all dependencies:
```bash
npm install
```

### 4. Database Sync and Seeding
Sync your local SQLite schema and run the seed script to generate **6 non-overlapping 30-minute appointments across the next three days** formatted in the `Asia/Kolkata` timezone:
```bash
npx prisma generate
npx prisma db push
npm run db:seed
```

### 5. Start Local Server
Run the local Next.js development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 6. Run Automated Tests
To run the automated integration test suite checking concurrency bounds and cancellation releases:
```bash
npm run test
```

---

## 🎯 Three Key Product & Design Decisions

### 1. Pre-Booking Availability (Slot Finder First)
* **The Decision**: Display available slots *before* asking for any customer contact information.
* **The Reason**: Conventional forms make customers fill out multiple input fields, only to disclose at the very end that no appointments are available. Reversing this flow respects the user's time and drastically reduces drop-offs.

### 2. Agentic AI Diagnostics Assistant (Friction-Free Triage)
* **The Decision**: Integrate an optional chat drawer in Step 1 that converses with the user, classifies their problem (Phone vs Laptop), estimates potential repair costs, and generates a structured technical summary.
* **The Reason**: Many users find technical issues hard to explain in writing. The AI assistant guides them through structured questions (e.g. drop history, wet exposure, battery drainage patterns) and auto-drafts a detailed memo for the technician. This reduces customer cognitive friction and accelerates technician diagnostics readiness.

### 3. Transaction-Locked Concurrency & Non-Destructive Recovery
* **The Decision**: Lock slots inside a transaction (`db.$transaction`) and enforce unique constraints, combined with local React state retention during errors.
* **The Reason**: If two users attempt to book the final available slot concurrently, exactly one succeeds. The unsuccessful user gets redirected to a distinct Slot Conflict modal. Instead of erasing their form, they can instantly select another slot with **zero re-typing effort** as all other details (name, email, description) remain pre-filled in client memory.

---

## 🏛️ Architecture & Data Model

Rove is built as a single-monolith serverless application. Client screens communicate with backend API Routes via standard REST endpoints. 

### Data Model (Relational Schema)
* **`AppointmentSlot`**: Represents a 30-minute physical repair window. Holds a `@unique` one-to-one relation to a Booking to prevent double reservations.
* **`Booking`**: Holds customer credentials, server-locked service attributes, technical issue notes, and status (`CONFIRMED` | `CANCELLED`).
* **Indexes**: Enforced on `startTime` (for fast availability fetching) and `privateToken` (for high-speed secure dashboard load).

---

## 🛡️ Concurrency, Idempotency, and Security

### Concurrency Protection
The database layer enforces concurrency safety. Using Prisma's transactional boundary, when a reservation starts:
1. The slot status is queried. If `isBooked` is true, it fails immediately.
2. The slot is updated to `isBooked: true`.
3. The booking record is created under the `@unique` constraint of the `appointmentSlotId`.
Any simultaneous insertion trying to reserve the same slot is instantly rejected, returning a `409 Conflict` to the client.

### Double-Click & Retry Idempotency
* **Client-side**: Submit buttons are disabled immediately upon clicking, displaying a spinner and friendly text ("Locking Slot...").
* **Server-side**: Prior to creating a booking, the server verifies if an active booking matching the same slot and user credentials already exists. If found, it safely returns the existing record, preventing duplicate slot allocation.

### Cryptographic Security (Private Link Access)
Instead of incrementing IDs (e.g. `/booking/1`), the system assigns each booking a cryptographically secure, random 128-bit **`privateToken` (UUIDv4)**.
* **Why?**: This prevents malicious scanning or URL guessing of customer information.
* **Access Policy**: The private URL is the sole authentication vector. It keeps the experience completely frictionless (no login or password screens), but places a clear security notice informing the user that anyone with the link can access the details or cancel the booking.

---

## ⚙️ Key Technical Assumptions

* **Shop Timezone**: All dates are stored as UTC timestamps in the database, but are parsed and displayed to customers in the local shop timezone, `Asia/Kolkata` (IST), using the native ECMAScript `Intl.DateTimeFormat` API.
* **Single Technician**: There is only one shared technician; thus, any slot holds at most one active booking across both Laptop and Phone diagnostics.
* **Non-overlapping Intervals**: Slots are treated as fixed 30-minute blocks. If slot A is 10:00 - 10:30 and slot B is 14:00 - 14:30, they are separate records with zero calendar-overlap checks required.

---

## 💡 Proposed Improvements & Automation

1. **Lightweight Post-Booking Automation**:
   * *Proposed*: Automatically trigger a transactional email queue (via Resend) on confirmation. Send an `.ics` calendar invitation and shop GPS coordinates along with their secure private cancellation link. This eliminates manual staff copy-pasting into WhatsApp or text.
2. **Turnaround Diagnostics Metrics**:
   * *Average words typed*: Track the difference in word-count/detail between standard manual typing and AI summaries.
   * *Technician Prep Time*: Hypothesize a **5-minute time saving** per device triage, as technicians can read structured symptoms before the device even arrives in-shop.

---

## 🤝 AI Assistance Disclosed

This application was designed, coded, and tested in partnership with **IBM Bob**, an AI software engineer agent.
* **Key Decisions Directed by Bob**:
  * Implementing a built-in *AI Fallback Mode* to guarantee the app remains fully functional and testable locally if the assessor does not have a Groq Cloud API key.
  * Running the automated tests against a live, real local SQLite database in memory / file (rather than mock libraries) to verify real ACID transactional locking on concurrent promises.

---
*Created for the Rove Full-Stack Developer Assessment.*
