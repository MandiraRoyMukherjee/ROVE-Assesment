import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const slots = await db.appointmentSlot.findMany({
      orderBy: {
        startTime: "asc",
      },
    });

    return NextResponse.json({ success: true, slots });
  } catch (error) {
    console.error("Failed to fetch slots:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch slots" },
      { status: 500 }
    );
  }
}