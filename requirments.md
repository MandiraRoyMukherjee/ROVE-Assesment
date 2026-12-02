MAKE BOOKING A REPAIR FEEL EFFORTLESS

Full-stack developer assignment

Build a small repair-booking experience that makes a confusing customer journey clear, trustworthy and pleasant. Use any suitable frontend, backend and persistent database. Framework-integrated server routes, UI libraries and managed services are welcome. This is a fictional assessment, not production work.

A MAJOR PRIORITY: EXCEPTIONAL UI AND UX

We want to see an exceptionally beautiful, intuitive product, not merely working screens. Customer UX and Visual Excellence and Delight together account for 45% of the assessment.

Show deliberate typography, spacing, composition, hierarchy and responsive layouts. Make choices easy to understand, reduce unnecessary effort, and use helpful copy and satisfying feedback. Give loading, empty, validation, conflict and error-recovery states the same care as the happy path.

Aim for a distinctive, polished experience people would enjoy using. Delight should reduce effort or uncertainty, not add distracting animation. Accessibility, speed and reliable engineering remain essential. Prioritize excellent execution of this small scope over extra features.

THE PROBLEM

A fictional repair business loses customers because its booking form shows unexplained service names, asks for contact details before showing availability, and gives vague confirmation messages. Customers cannot tell whether an appointment is confirmed or what to do next. Sometimes two people are promised the final available slot.

Your job is not to reproduce that form. Design and implement a better journey, and explain your most important decisions.

CUSTOMER JOURNEY


1.
Understand and choose between two repair services, with clear pricing and duration.

2.
See available appointments before entering personal information.

3.
Book using a name and email, then see an unambiguous confirmation and next step.

4.
Reload or reopen a private booking link to see the saved booking.

5.
Cancel that booking, see its updated status, and release the appointment for another customer.
BUSINESS RULES AND TEST DATA

• Services: Phone diagnosis, ₹299, 30 minutes; Laptop diagnosis, ₹499, 30 minutes. These are fixed diagnostic fees, not final repair quotes.

• One shared technician. Every appointment lasts 30 minutes and holds one booking across both services. Payment is not collected.

• Seed six non-overlapping appointments across the next three days on first setup. Store actual timestamps and display them clearly in the shop timezone, Asia/Kolkata. No live calendar integration is needed.

• A booking can only use a future, available appointment. A future confirmed booking can be cancelled immediately with no fee.

• The server decides price, duration and availability. Customer-provided values must not override these rules.

• If two customers attempt the same final appointment, exactly one succeeds. The other gets a useful recovery path without losing unrelated form input.

• A retried or double-clicked submission must not create duplicate bookings. Explain your retry semantics.

• Use a server-generated, unguessable private link or equivalent access mechanism. An incrementing booking ID alone must not grant access to customer details or cancellation.

No account system is required. A private booking link grants access to whoever possesses it; explain that limitation. Use fictional contact details only.

UX, VISUAL DESIGN AND PROBLEM-SOLVING EXPECTATIONS

• Make the primary path clear on a narrow phone and a desktop. Choose your own visual direction; no brand assets or mockups are supplied.

• Use intentional typography, spacing, hierarchy and helpful copy. We assess clarity and coherence, not resemblance to a particular design trend.

• Include meaningful loading, validation, no-availability, server-error, slot-conflict, confirmation and cancelled states where relevant.

• Make the core flow keyboard-operable, with visible focus, real labels, readable contrast and errors connected to their fields.

• Add one small interaction that genuinely reduces effort or uncertainty and explain its purpose. Decorative animation is not required. If using motion, respect reduced-motion preferences.

• Identify three sources of customer or staff effort in the original process. Implement one effort-saving improvement within the core journey and explain a lightweight automation for another. No additional dashboard or integration is required.

• Explain how you would measure the improvement, such as fewer steps, less re-entry or less staff intervention. Report observed counts where available; label predicted time savings as hypotheses, not measured results.

ENGINEERING REQUIREMENTS

• Persist bookings and cancellation state across server restarts. Provide reproducible setup and seed commands.

• Validate input on the server, handle errors deliberately, and keep secrets and customer details out of public responses and logs.

• Include automated tests for the most important booking invariant and at least one other meaningful failure or recovery path. State what remains manually tested.

• Explain how you would measure the improvement, such as fewer steps, less re-entry or less staff intervention. Report observed counts where available; label predicted time savings as hypotheses, not measured results.

• Explain the data model, API boundaries, concurrency control and private-link access.

SCOPE AND WORKING RULES

Do not build payments, email/SMS delivery, an admin panel, live chat, reviews, maps, multiple technicians, recurring calendars or a full authentication system.

No deployment, paid service or infrastructure account is required. A local demonstration is sufficient. Database constraints and simple transactions are welcome; microservices are not a requirement.

AI assistance, templates and libraries are allowed. Disclose material use and identify the decisions you made. Do not submit proprietary code.

If something is ambiguous, record a reasonable assumption and proceed. Do not silently change explicit business rules. We value explained trade-offs rather than guessing a hidden preferred solution.

WHAT TO SUBMIT


1.
Source repository or archive, with dependency lockfiles, an example environment file without secrets, and setup, seed, run and test commands.

2.
A concise README covering assumptions, three key product/design decisions, architecture, limitations, assistance used and proposed improvements.

3.
A short screen recording showing a phone-width happy path, an error/recovery path and persisted booking state.

4.
A verification note showing how you tested two simultaneous requests for one slot and a retried submission. Include automated evidence where implemented; label manual checks honestly.
Clearly distinguish implemented behavior from proposed improvements.

WHAT WE ASSESS

• Customer UX — 20%: Clear decisions and recovery.

• Visual Excellence and Delight — 25%: Distinctive, polished, accessible UI.

• Backend and data integrity — 20%: Correct, persistent bookings.

• Critical thinking — 15%: Reasoned priorities and trade-offs.

• Code and architecture — 10%: Readable, proportionate structure.

• Testing and verification — 10%: Meaningful failure coverage.

Visual scoring distinguishes functional screens from cohesive product-quality work. Typography, spacing, composition, responsive behavior, crafted feedback and polish across error states all count. Delight must make the experience easier, not slower.

All business rules and prices above are fictional test data.