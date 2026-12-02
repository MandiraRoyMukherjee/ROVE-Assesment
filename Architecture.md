# Rove Repair Booking Experience: HLD & LLD Architectural Specification

This document details the High-Level Design (HLD) and Low-Level Design (LLD) for the **Rove Repair Booking Experience**, explaining our architectural decisions, technical choices, and details of how each business requirement is robustly solved.

---

## 1. What We Are Building: A Short Summary

We are building a highly polished, single-technician repair booking web application. The core objective is to replace a frustrating customer experience with an exceptionally beautiful, clear, and reassuring journey. 

### The Core Flow
1. **Choose Service & Pre-Diagnose (AI Powered)**: The user chooses between **Phone Diagnosis (₹299, 30m)** and **Laptop Diagnosis (₹499, 30m)**. To save effort and build trust, the user can use an **Agentic AI Pre-Diagnosis Helper** that analyzes symptoms via a quick chat, estimates potential hardware costs, and auto-drafts a technical summary for the technician.
2. **Find Available Slots First**: The user is immediately shown a list of available 30-minute appointments *before* entering any personal details. This addresses the frustration of entering contact info only to find out there is no slot.
3. **Contact Details & Secure Booking**: The user inputs their Name and Email to finalize the booking.
4. **Unambiguous Confirmation & Private Link**: Upon booking, the user sees an explicit, pleasant confirmation page with a server-generated, cryptographically secure, unguessable **Private Booking Link** (e.g. `/booking/a8f9c2d1-e5b0-4f81-9b16-cd349fb27a81`).
5. **Manage & Cancel**: Loading this private link allows the customer to view their booking details or cancel it instantly (if it's in the future), immediately freeing up that slot for other customers.

---

## 2. Why We Chose This Tech Stack

Our selected stack is **Next.js 14+ (App Router)**, **TypeScript**, **Tailwind CSS**, **Shadcn UI**, **Prisma ORM**, and **SQLite (Dev) / PostgreSQL (Prod/Vercel)**, integrated with **Groq Cloud API (Llama 3)**.

| Technology | Role | Why We Chose It |
| :--- | :--- | :--- |
| **Next.js 14+ (App Router)** | Full-Stack Framework | Compiles both frontend client screens and server-side backend Route Handlers/Server Actions into a single cohesive codebase. Designed for zero-config, highly-optimized deployments on **Vercel**. |
| **Tailwind CSS + Shadcn UI** | Styling & UI Components | Shadcn UI provides accessible, keyboard-operable, and responsive unstyled primitives (Radix UI) designed with Tailwind CSS. It enables visual excellence, deliberate typography, and high-quality feedback states (loading, errors, transitions). |
| **Prisma ORM** | Database Access | Provides a type-safe database client and declarative migrations. Let's us define schema relations clearly and switch transparently between SQLite (for local dev and testing) and PostgreSQL (for production). |
| **SQLite (Dev) / PostgreSQL (Prod)** | Persistence | SQLite is perfect for local testing and zero-setup requirements. PostgreSQL on Vercel (e.g. Neon) is used in production to support persistent serverless database connections and robust ACID transaction boundaries for concurrency control. |
| **Groq API (Llama 3 70B)** | Agentic AI Brain | Groq offers blistering speed (sub-second token generation), enabling a real-time conversational pre-diagnosis assistant that guides users, structures data, and outputs clean JSON without lag. |

---

## 3. High-Level Design (HLD)

The system is organized as a monolithic full-stack Next.js application. All requests, whether for static assets, SSR pages, or API endpoints, flow through Vercel's edge/serverless infrastructure.

### System Architecture Diagram

```mermaid
graph TD
    Client[Web Browser: Mobile & Desktop] <-->|HTTPS / JSON| NextJS[Next.js 14 Fullstack Server]
    
    subgraph NextJS [Next.js App Router (Hosted on Vercel)]
        FE[React Frontend Client Components] <-->|State/UI Hooks| ServerActions[Next.js Server Actions / API Routes]
        ServerActions -->|Prisma Client| ORM[Prisma ORM]
        ServerActions <-->|Chat Prompts / JSON| GroqAPI[Groq API Client]
    end

    GroqAPI <-->|Llama 3 Chat Completion| GroqCloud[Groq Cloud Inference]
    ORM <-->|SQL Queries / ACID Transactions| Database[(SQLite Local / PostgreSQL Neon)]
```

### Component Flow

1. **`Landing View`**: Displays the two diagnostic services side-by-side with clear pricing and durations. Integrates the optional AI diagnostic chat drawer.
2. **`Appointment Finder View`**: Renders a calendar/timeline grid of slots seeded in the `Asia/Kolkata` timezone, highlighting available future slots.
3. **`Booking Submission Form`**: Prompts for Name and Email, handles submission with loading state, and redirects to the confirmation view.
4. **`Private Booking View` (`/booking/[token]`)**: Displays booking status (Confirmed/Cancelled), slot details, and a cancellation panel.
5. **`API Route Handler: Booking Engine`**: Validates input, manages transactional slot reservation, and outputs the unique booking token.
6. **`API Route Handler: AI Diagnostics`**: Handles chat history, interacts with Groq to generate diagnostic assessments, and returns structured technical notes.

---

## 4. Low-Level Design (LLD)

### 4.1 Database Schema (Prisma Model)

To manage slots, bookings, and services, we model the relational database schema below:

```prisma
datasource db {
  provider = "sqlite" // Changed to postgresql in production env
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model AppointmentSlot {
  id        String   @id @default(uuid())
  startTime DateTime // UTC timestamp
  endTime   DateTime // UTC timestamp
  isBooked  Boolean  @default(false)
  booking   Booking? // One-to-one relation: each slot can hold at most one booking

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([startTime])
}

model Booking {
  id                 String          @id @default(uuid())
  privateToken       String          @unique @default(uuid()) // Unguessable token for URLs
  serviceType        String          // "PHONE" | "LAPTOP"
  servicePrice       Int             // In INR, locked at booking time (₹299 or ₹499)
  serviceDuration    Int             // In minutes (30)
  customerName       String
  customerEmail      String
  issueDescription   String          @default("") // Technical summary (drafted by user or AI)
  aiDiagnosticNotes  String?         // Structured summary generated by Groq
  status             String          @default("CONFIRMED") // "CONFIRMED" | "CANCELLED"
  
  // Relation
  appointmentSlotId  String          @unique
  appointmentSlot    AppointmentSlot @relation(fields: [appointmentSlotId], references: [id], onDelete: Cascade)

  createdAt          DateTime        @default(now())
  updatedAt          DateTime        @updatedAt

  @@index([privateToken])
}
```

### 4.2 Concurrency Control (Preventing Double Booking)

If two customers attempt to book the final available appointment slot simultaneously, our architecture guarantees that **exactly one succeeds** and the other is returned a graceful error state with a recovery flow (retaining their entered form data).

We enforce this through **two layers of defense**:
1. **Database-Level Isolation and Constraints**:
   - The `appointmentSlotId` in the `Booking` model is marked `@unique`. 
   - When saving a booking, Prisma executes a database transaction (`prisma.$transaction`).
   - We query the slot status inside the transaction using a locking write or check:
     ```typescript
     await prisma.$transaction(async (tx) => {
       const slot = await tx.appointmentSlot.findUnique({
         where: { id: slotId },
       });
       if (!slot || slot.isBooked) {
         throw new Error("SLOT_ALREADY_TAKEN");
       }
       // Mark slot as booked
       await tx.appointmentSlot.update({
         where: { id: slotId },
         data: { isBooked: true },
       });
       // Create booking
       return await tx.booking.create({
         data: { ... },
       });
     });
     ```
   - On PostgreSQL, this transaction guarantees serializable or read-committed isolation with locks. If a concurrent transaction tries to update the same slot, it will block or fail on the unique key constraint of `appointmentSlotId` or find `isBooked` already set to `true`.
2. **Graceful UI Recovery**:
   - If the backend returns `SLOT_ALREADY_TAKEN`, the client frontend displays a distinct **Slot Conflict Error dialog**.
   - The customer can immediately choose a different appointment slot on-screen.
   - **Crucially, all other entered inputs (Name, Email, Device Type, and AI diagnostic draft) are preserved in local state**, requiring zero typing re-entry.

### 4.3 Idempotency and Retry Semantics

To prevent double-clicking or network retries from creating duplicate bookings:
- **Client-side Prevention**: Submit buttons are disabled immediately upon click, displaying a clear loading spinner with helpful copy.
- **Server-side Idempotency Check**:
  - The client generates a unique client-side transaction token (UUID) when starting the checkout phase.
  - Alternatively, the server checks if there is already an active (non-cancelled) booking with the exact same `appointmentSlotId`. Since `appointmentSlotId` is a unique index in the active `Booking` model, database-level constraint prevents duplicate bookings for a single slot.
  - If a retry request comes in for an already-booked slot, the server safely responds with either a conflict or returns the already-created booking if it recognizes a matching idempotent payload, preventing duplication.

### 4.4 Cryptographically Secure Private Booking Link

- We do not expose incrementing IDs like `/booking/1` or `/booking/2`, which would allow malicious scraping of other clients' data.
- Instead, each booking gets a cryptographically secure, random 128-bit **`privateToken` (UUIDv4)**.
- The URL is of the format: `/booking/[privateToken]`.
- **Access Policy**: Whoever possesses the private URL has access to that specific booking page. There is no account registration needed, keeping the flow ultra-frictionless. The page clearly states: *"Anyone with this link can view and cancel this booking. Please keep it private."*

### 4.5 Agentic AI: Conversational Pre-Diagnosis Helper

An **Agentic AI Diagnostic Assistant** will be integrated directly into the service selection step.

- **Trigger**: Next to each service description, there is a "Let AI Diagnose Device" button.
- **The Engine**: A route `/api/ai/diagnose` accepts chat messages. It feeds them to Groq's `llama3-70b-8192` model with a system prompt instructing it to act as a **certified technical hardware support agent**.
- **Agentic Capabilities**:
  - It asks targeted, sequential diagnostic questions (e.g. wet device, battery symptoms, screen behavior).
  - It classifies whether the device needs standard Phone/Laptop diagnosis or custom attention.
  - It estimates a range of potential hardware costs (clearly noting it's a non-binding prediction based on symptom patterns).
  - It generates a **structured technical JSON summary** containing:
    1. Symptoms identified.
    2. Estimated issue (e.g., Motherboard short-circuit vs Screen panel failure).
    3. Suggested diagnostic service.
    4. Short technician memo.
- **Outcome**: When the chat completes, the agent automatically pre-fills the booking system's issue description field with this expert-drafted memo, reducing user typing to almost zero.

---

## 5. Effort-Saving Analysis & Measurements

To align with requirements, we identified **three key sources of friction** in typical booking systems and design lightweight solutions:

1. **Friction 1 (Customer Effort)**: Describing tech issues in writing. Many users don't know the right terms, leading to vague explanations like "broken" or "not working".
   - *Solution (Implemented)*: **The Agentic AI Assistant** engages in interactive diagnostic chat, structures the issue, and drafts the technical summary automatically.
2. **Friction 2 (Staff Effort)**: Booking conflicts and double-bookings require manual coordination, calls, or emails to reschedule disappointed customers.
   - *Solution (Implemented)*: Real-time transactional booking state that prevents double bookings instantly and guides the customer to select another slot immediately without losing inputs.
3. **Friction 3 (Staff Effort)**: Booking confirmations, instructions on how to reach the shop, and private-link retrieval are usually handled manually by phone/WhatsApp.
   - *Lightweight Automation Proposal*: Implement an automated system that triggers on booking confirmation to automatically queue a transactional email (e.g., via Resend) sending a calendar invite (.ics file) with shop coordinates, slot timing, and the private cancellation link.

### Proposed Measurement Framework

| Improvement | Metric Checked | Estimated / Hypothesized Time Saved |
| :--- | :--- | :--- |
| **Agentic AI Assistant** | Average words typed by user / quality of description. | **Customer Saving**: Saves ~3 minutes of typing. <br>**Staff Saving**: Saves ~5 minutes of triage time per device. |
| **Pre-Booking Slot View** | Drop-off rate before entering info. | **Customer Saving**: Reduces unnecessary details entry by 100% for unavailable days. |
| **Transactional Auto-Release**| Time slot remains locked during cancellation. | **Staff Saving**: Zero manual intervention needed to free slots; 100% automated release. |

---

## 6. Testing & Validation Blueprint

The primary booking invariant and failure recovery are verified via automated tests:
1. **Double Booking Invariant**: Spin up concurrent requests targeting the same seeded slot. Assert that exactly one booking is created and the other returns `SLOT_ALREADY_TAKEN`.
2. **Cancellation Availability Flow**: Book an active slot, verify availability goes to `false`, cancel it via the private token, and assert availability goes back to `true`.
3. **Manual Verification**: Cross-browser focus traversal, keyboard-only tab navigation, and visual checking of states on simulated iPhone/Pixel layouts.

---
*Document designed and structured by Bob.*
