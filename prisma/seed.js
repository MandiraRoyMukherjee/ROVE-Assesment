const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Clearing existing bookings and slots...');
  await prisma.booking.deleteMany({});
  await prisma.appointmentSlot.deleteMany({});

  console.log('Generating 6 non-overlapping slots across the next 3 days in Asia/Kolkata timezone...\n');
  
  const today = new Date();
  
  // Helper to create date in Asia/Kolkata timezone and convert to UTC
  // Kolkata is UTC + 5:30 (330 minutes)
  function createKolkataDate(daysAhead, hours, minutes) {
    const d = new Date(today);
    d.setDate(today.getDate() + daysAhead);
    
    // We want to set the time in Kolkata timezone
    // Desired Kolkata Time = UTC + 5.5 hours -> UTC Time = Desired Kolkata Time - 5.5 hours (330 minutes)
    const utcDate = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0));
    
    // Total minutes from start of day in Kolkata time
    let totalUtcMinutes = (hours * 60 + minutes) - 330;
    
    utcDate.setUTCMinutes(totalUtcMinutes);
    return utcDate;
  }

  // Define 6 slots: 2 slots per day for the next 3 days
  const slotDefinitions = [
    // Day 1 (Tomorrow)
    { daysAhead: 1, startHour: 10, startMin: 0, endHour: 10, endMin: 30 },
    { daysAhead: 1, startHour: 14, startMin: 0, endHour: 14, endMin: 30 },
    // Day 2 (Day after tomorrow)
    { daysAhead: 2, startHour: 11, startMin: 0, endHour: 11, endMin: 30 },
    { daysAhead: 2, startHour: 15, startMin: 0, endHour: 15, endMin: 30 },
    // Day 3 (Three days from now)
    { daysAhead: 3, startHour: 12, startMin: 0, endHour: 12, endMin: 30 },
    { daysAhead: 3, startHour: 16, startMin: 0, endHour: 16, endMin: 30 },
  ];

  const slots = [];
  for (const def of slotDefinitions) {
    const startTime = createKolkataDate(def.daysAhead, def.startHour, def.startMin);
    const endTime = createKolkataDate(def.daysAhead, def.endHour, def.endMin);
    slots.push({ startTime, endTime });
  }

  // Create slots in DB
  for (const slot of slots) {
    const created = await prisma.appointmentSlot.create({
      data: {
        startTime: slot.startTime,
        endTime: slot.endTime,
        isBooked: false,
      },
    });
    
    // Format to Asia/Kolkata string for verification print
    const kolkataFormatter = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    
    console.log(`Seeded Slot: ID ${created.id}`);
    console.log(`  UTC: ${created.startTime.toISOString()} -> ${created.endTime.toISOString()}`);
    console.log(`  Kolkata Local: ${kolkataFormatter.format(created.startTime)} -> ${kolkataFormatter.format(created.endTime)}\n`);
  }

  console.log('Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });