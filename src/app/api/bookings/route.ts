import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { z } from "zod";

const bookingSchema = z.object({
  serviceType: z.enum(["PHONE", "LAPTOP"]),
  customerName: z.string().trim().min(1, "Name is required"),
  customerEmail: z.string().trim().email("Invalid email address"),
  appointmentSlotId: z.string().min(1, "Slot ID is required"),
  issueDescription: z.string().optional(),
  aiDiagnosticNotes: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validation = bookingSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, errors: validation.error.format() },
        { status: 400 }
      );
    }

    const {
      serviceType,
      customerName,
      customerEmail,
      appointmentSlotId,
      issueDescription = "",
      aiDiagnosticNotes = "",
    } = validation.data;

    // Server-side lock on prices and durations
    const servicePrice = serviceType === "PHONE" ? 299 : 499;
    const serviceDuration = 30; // 30 minutes

    // Perform inside database transaction
    const booking = await db.$transaction(async (tx) => {
      // 1. Fetch slot
      const slot = await tx.appointmentSlot.findUnique({
        where: { id: appointmentSlotId },
      });

      if (!slot) {
        throw new Error("SLOT_NOT_FOUND");
      }

      // Check if slot is already booked
      if (slot.isBooked) {
        throw new Error("SLOT_ALREADY_TAKEN");
      }

      // Check if slot is in the past (only future bookings allowed)
      if (new Date(slot.startTime).getTime() < Date.now()) {
        throw new Error("SLOT_IN_PAST");
      }

      // 2. Idempotency Check: if user double clicked and already created a booking
      const existingBooking = await tx.booking.findFirst({
        where: {
          appointmentSlotId,
          customerEmail,
          customerName,
          status: "CONFIRMED",
        },
      });

      if (existingBooking) {
        return existingBooking;
      }

      // 3. Mark slot as booked
      await tx.appointmentSlot.update({
        where: { id: appointmentSlotId },
        data: { isBooked: true },
      });

      // 4. Create booking
      return await tx.booking.create({
        data: {
          serviceType,
          servicePrice,
          serviceDuration,
          customerName,
          customerEmail,
          issueDescription,
          aiDiagnosticNotes,
          appointmentSlotId,
          status: "CONFIRMED",
        },
      });
    });

    return NextResponse.json({ success: true, booking }, { status: 201 });
  } catch (error: any) {
    console.error("Booking transaction error:", error.message || error);

    if (error.message === "SLOT_ALREADY_TAKEN") {
      return NextResponse.json(
        { success: false, code: "SLOT_ALREADY_TAKEN", error: "This appointment slot is no longer available." },
        { status: 409 }
      );
    }

    if (error.message === "SLOT_IN_PAST") {
      return NextResponse.json(
        { success: false, code: "SLOT_IN_PAST", error: "You cannot book an appointment in the past." },
        { status: 400 }
      );
    }

    if (error.message === "SLOT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, code: "SLOT_NOT_FOUND", error: "The requested appointment slot does not exist." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: false, error: "An unexpected server error occurred." },
      { status: 500 }
    );
  }
}