import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(
  request: Request,
  { params }: { params: { token: string } }
) {
  try {
    const { token } = params;

    const booking = await db.booking.findUnique({
      where: { privateToken: token },
      include: {
        appointmentSlot: true,
      },
    });

    if (!booking) {
      return NextResponse.json(
        { success: false, error: "Booking not found" },
        { status: 404 }
      );
    }

    // Return the booking data
    return NextResponse.json({ success: true, booking });
  } catch (error) {
    console.error("Failed to fetch booking:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch booking" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { token: string } }
) {
  try {
    const { token } = params;
    const body = await request.json();

    if (body.action !== "CANCEL") {
      return NextResponse.json(
        { success: false, error: "Invalid action" },
        { status: 400 }
      );
    }

    const booking = await db.booking.findUnique({
      where: { privateToken: token },
      include: {
        appointmentSlot: true,
      },
    });

    if (!booking) {
      return NextResponse.json(
        { success: false, error: "Booking not found" },
        { status: 404 }
      );
    }

    if (booking.status === "CANCELLED") {
      return NextResponse.json(
        { success: false, error: "Booking is already cancelled" },
        { status: 400 }
      );
    }

    // Enforce business rule: A booking can only use/cancel future appointments
    const now = Date.now();
    const startTime = new Date(booking.appointmentSlot.startTime).getTime();
    if (startTime < now) {
      return NextResponse.json(
        { success: false, error: "Past bookings cannot be cancelled" },
        { status: 400 }
      );
    }

    // Cancel and release slot inside database transaction
    const updatedBooking = await db.$transaction(async (tx) => {
      // 1. Release slot
      await tx.appointmentSlot.update({
        where: { id: booking.appointmentSlotId },
        data: { isBooked: false },
      });

      // 2. Update booking status
      return await tx.booking.update({
        where: { id: booking.id },
        data: { status: "CANCELLED" },
        include: {
          appointmentSlot: true,
        },
      });
    });

    return NextResponse.json({ success: true, booking: updatedBooking });
  } catch (error) {
    console.error("Cancellation error:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred during cancellation" },
      { status: 500 }
    );
  }
}