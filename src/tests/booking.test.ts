import { db } from "../lib/db";

describe("Booking Core Invariants and Concurrency Control", () => {
  // Clean up test slots after running
  const createdSlotIds: string[] = [];

  afterAll(async () => {
    // Cleanup any test bookings and slots created during the tests
    if (createdSlotIds.length > 0) {
      await db.booking.deleteMany({
        where: { appointmentSlotId: { in: createdSlotIds } },
      });
      await db.appointmentSlot.deleteMany({
        where: { id: { in: createdSlotIds } },
      });
    }
    await db.$disconnect();
  });

  // Helper to create a fresh test slot in the future
  async function createTestSlot(hoursAhead: number) {
    const startTime = new Date();
    startTime.setHours(startTime.getHours() + hoursAhead);
    const endTime = new Date(startTime.getTime() + 30 * 60 * 1000); // + 30 mins

    const slot = await db.appointmentSlot.create({
      data: {
        startTime,
        endTime,
        isBooked: false,
      },
    });
    createdSlotIds.push(slot.id);
    return slot;
  }

  // Core Booking Transaction Logic (matches the route implementation)
  async function bookSlotTransaction(payload: {
    serviceType: "PHONE" | "LAPTOP";
    customerName: string;
    customerEmail: string;
    appointmentSlotId: string;
  }) {
    const servicePrice = payload.serviceType === "PHONE" ? 299 : 499;
    const serviceDuration = 30;

    return await db.$transaction(async (tx) => {
      // 1. Fetch slot
      const slot = await tx.appointmentSlot.findUnique({
        where: { id: payload.appointmentSlotId },
      });

      if (!slot) {
        throw new Error("SLOT_NOT_FOUND");
      }

      // Check if slot is already booked
      if (slot.isBooked) {
        throw new Error("SLOT_ALREADY_TAKEN");
      }

      // Check if slot is in the past
      if (new Date(slot.startTime).getTime() < Date.now()) {
        throw new Error("SLOT_IN_PAST");
      }

      // 2. Mark slot as booked
      await tx.appointmentSlot.update({
        where: { id: payload.appointmentSlotId },
        data: { isBooked: true },
      });

      // 3. Create booking
      return await tx.booking.create({
        data: {
          serviceType: payload.serviceType,
          servicePrice,
          serviceDuration,
          customerName: payload.customerName,
          customerEmail: payload.customerEmail,
          issueDescription: "Test booking description.",
          appointmentSlotId: payload.appointmentSlotId,
          status: "CONFIRMED",
        },
      });
    });
  }

  // Core Cancellation Transaction Logic (matches the route implementation)
  async function cancelBookingTransaction(token: string) {
    const booking = await db.booking.findUnique({
      where: { privateToken: token },
      include: { appointmentSlot: true },
    });

    if (!booking) {
      throw new Error("BOOKING_NOT_FOUND");
    }

    if (booking.status === "CANCELLED") {
      throw new Error("ALREADY_CANCELLED");
    }

    // Cancel and release slot inside database transaction
    return await db.$transaction(async (tx) => {
      // 1. Release slot
      await tx.appointmentSlot.update({
        where: { id: booking.appointmentSlotId },
        data: { isBooked: false },
      });

      // 2. Update booking status
      return await tx.booking.update({
        where: { id: booking.id },
        data: { status: "CANCELLED" },
        include: { appointmentSlot: true },
      });
    });
  }

  test("Invariant 1: If two users book concurrently, exactly one succeeds and the other fails", async () => {
    // 1. Create a fresh test slot
    const slot = await createTestSlot(4); // 4 hours in future

    // 2. Spawn two simultaneous booking requests for the same slot
    const promise1 = bookSlotTransaction({
      serviceType: "PHONE",
      customerName: "Alice Smith",
      customerEmail: "alice@example.com",
      appointmentSlotId: slot.id,
    });

    const promise2 = bookSlotTransaction({
      serviceType: "LAPTOP",
      customerName: "Bob Jones",
      customerEmail: "bob@example.com",
      appointmentSlotId: slot.id,
    });

    // 3. Execute concurrently and capture results
    const results = await Promise.allSettled([promise1, promise2]);

    const succeeded = results.filter((r) => r.status === "fulfilled");
    const failed = results.filter((r) => r.status === "rejected");

    // Assertions
    expect(succeeded.length).toBe(1);
    expect(failed.length).toBe(1);

    // Verify successful booking
    const successResult = succeeded[0] as PromiseFulfilledResult<any>;
    expect(successResult.value.appointmentSlotId).toBe(slot.id);
    expect(["Alice Smith", "Bob Jones"]).toContain(successResult.value.customerName);

    // Verify failed booking error message
    const failureResult = failed[0] as PromiseRejectedResult;
    expect(failureResult.reason.message).toBe("SLOT_ALREADY_TAKEN");

    // Verify database state: Slot is marked booked
    const updatedSlot = await db.appointmentSlot.findUnique({
      where: { id: slot.id },
    });
    expect(updatedSlot?.isBooked).toBe(true);

    // Verify database state: Only one booking is recorded
    const bookings = await db.booking.findMany({
      where: { appointmentSlotId: slot.id },
    });
    expect(bookings.length).toBe(1);
  });

  test("Invariant 2: Cancelling a confirmed booking releases the slot and sets status to CANCELLED", async () => {
    // 1. Create a fresh test slot and book it
    const slot = await createTestSlot(5); // 5 hours in future
    const booking = await bookSlotTransaction({
      serviceType: "LAPTOP",
      customerName: "Charlie Brown",
      customerEmail: "charlie@example.com",
      appointmentSlotId: slot.id,
    });

    // Verify booked state
    let checkSlot = await db.appointmentSlot.findUnique({ where: { id: slot.id } });
    expect(checkSlot?.isBooked).toBe(true);

    // 2. Cancel the booking
    const cancelledBooking = await cancelBookingTransaction(booking.privateToken);

    // Verify cancelled state
    expect(cancelledBooking.status).toBe("CANCELLED");
    expect(cancelledBooking.appointmentSlot.isBooked).toBe(false);

    // 3. Verify slot availability is restored in database
    checkSlot = await db.appointmentSlot.findUnique({ where: { id: slot.id } });
    expect(checkSlot?.isBooked).toBe(false);
  });
});