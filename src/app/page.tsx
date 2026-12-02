"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Phone,
  Laptop,
  Calendar,
  Clock,
  Sparkles,
  User,
  Mail,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Loader2,
  ChevronRight,
  Send,
  MessageSquare,
  AlertCircle
} from "lucide-react";

// Types matching our Prisma model
interface AppointmentSlot {
  id: string;
  startTime: string;
  endTime: string;
  isBooked: boolean;
}

export default function BookingPage() {
  const router = useRouter();

  // Navigation / Wizard State
  const [step, setStep] = useState<number>(1); // 1: Service, 2: Slot, 3: Details

  // Form Field State
  const [serviceType, setServiceType] = useState<"PHONE" | "LAPTOP" | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState<string>("");
  const [customerEmail, setCustomerEmail] = useState<string>("");
  const [issueDescription, setIssueDescription] = useState<string>("");
  const [aiDiagnosticNotes, setAiDiagnosticNotes] = useState<string>("");

  // API Data State
  const [slots, setSlots] = useState<AppointmentSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Validation / Error States
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [conflictError, setConflictError] = useState<boolean>(false);

  // AI Chat Triage State
  const [aiChatOpen, setAiChatOpen] = useState<boolean>(false);
  const [aiMessages, setAiMessages] = useState<Array<{ role: "user" | "assistant"; content: string }>>([]);
  const [aiInput, setAiInput] = useState<string>("");
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiSummaryApplied, setAiSummaryApplied] = useState<boolean>(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Load slots on mount
  useEffect(() => {
    fetchSlots();
  }, []);

  // Scroll AI chat to bottom
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [aiMessages, aiLoading]);

  const fetchSlots = async () => {
    try {
      setLoadingSlots(true);
      const res = await fetch("/api/slots");
      const data = await res.json();
      if (data.success) {
        setSlots(data.slots);
      } else {
        setGeneralError("Failed to load appointment schedule. Please refresh.");
      }
    } catch (err) {
      setGeneralError("Could not connect to the scheduling server.");
    } finally {
      setLoadingSlots(false);
    }
  };

  // Group slots by date in Asia/Kolkata timezone
  const getGroupedSlots = () => {
    const groups: Record<string, AppointmentSlot[]> = {};
    
    slots.forEach((slot) => {
      const date = new Date(slot.startTime);
      // Format to Kolkata date string (e.g., "Thursday, 3 Dec")
      const localDateStr = date.toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "long",
        day: "numeric",
        month: "short"
      });

      if (!groups[localDateStr]) {
        groups[localDateStr] = [];
      }
      groups[localDateStr].push(slot);
    });

    return groups;
  };

  const handleServiceSelect = (type: "PHONE" | "LAPTOP") => {
    setServiceType(type);
    setFormErrors((prev) => ({ ...prev, service: "" }));
  };

  const handleNextToSlots = () => {
    if (!serviceType) {
      setFormErrors({ service: "Please select a diagnostic service before proceeding." });
      return;
    }
    setStep(2);
  };

  const handleNextToDetails = () => {
    if (!selectedSlotId) {
      setFormErrors({ slot: "Please select an appointment time slot." });
      return;
    }
    setFormErrors({});
    setStep(3);
  };

  const validateDetailsForm = () => {
    const errors: Record<string, string> = {};
    if (!customerName.trim()) {
      errors.name = "Full name is required.";
    }
    if (!customerEmail.trim()) {
      errors.email = "Email address is required.";
    } else if (!/\S+@\S+\.\S+/.test(customerEmail)) {
      errors.email = "Please enter a valid email address.";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateDetailsForm()) return;

    try {
      setSubmitting(true);
      setGeneralError(null);

      const payload = {
        serviceType,
        customerName,
        customerEmail,
        appointmentSlotId: selectedSlotId,
        issueDescription: issueDescription || "Diagnostic booking.",
        aiDiagnosticNotes: aiDiagnosticNotes || undefined
      };

      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (res.status === 201 && data.success) {
        // Successful booking! Trigger canvas-confetti blast
        try {
          const confetti = (await import("canvas-confetti")).default;
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 }
          });
        } catch (e) {
          console.error("Confetti failed to explode", e);
        }

        // Redirect to secure unguessable private link page
        router.push(`/booking/${data.booking.privateToken}`);
      } else if (res.status === 409 && data.code === "SLOT_ALREADY_TAKEN") {
        // Slot conflict! Trigger custom recovery flow
        setConflictError(true);
      } else {
        setGeneralError(data.error || "Failed to finalize booking. Please try again.");
      }
    } catch (err) {
      setGeneralError("A network error occurred. Please verify your connection.");
    } finally {
      setSubmitting(false);
    }
  };

  // AI Diagnostic Chat Handlers
  const startAiTriage = () => {
    if (!serviceType) {
      setFormErrors({ service: "Select device category (Phone/Laptop) before launching AI assistant." });
      return;
    }
    setAiChatOpen(true);
    setAiSummaryApplied(false);
    
    // Seed initial system greeting if empty
    if (aiMessages.length === 0) {
      setAiMessages([
        {
          role: "assistant",
          content: `Hi! I'm your Rove AI pre-diagnostic assistant. Let's run a quick symptom assessment for your ${serviceType === "PHONE" ? "Phone" : "Laptop"}. Can you tell me what symptoms the device is showing (e.g. won't charge, broken glass, freezing)?`
        }
      ]);
    }
  };

  const handleSendAiMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiInput.trim() || aiLoading) return;

    const userMsg = { role: "user" as const, content: aiInput.trim() };
    setAiMessages((prev) => [...prev, userMsg]);
    setAiInput("");
    setAiLoading(true);

    try {
      const res = await fetch("/api/ai/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CHAT",
          serviceType,
          messages: [...aiMessages, userMsg]
        })
      });
      const data = await res.json();
      if (data.success) {
        setAiMessages((prev) => [...prev, data.message]);
      } else {
        setAiMessages((prev) => [
          ...prev,
          { role: "assistant", content: "I encountered a minor connection glitch. Could you try saying that again?" }
        ]);
      }
    } catch (err) {
      setAiMessages((prev) => [
        ...prev,
        { role: "assistant", content: "I cannot reach the diagnostics mainframe. Please check your internet connection." }
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiSummary = async () => {
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SUMMARIZE",
          serviceType,
          messages: aiMessages
        })
      });
      const data = await res.json();
      if (data.success) {
        setIssueDescription(data.summary);
        setAiDiagnosticNotes(data.summary);
        setAiSummaryApplied(true);
        setTimeout(() => {
          setAiChatOpen(false);
          // Advance to slots automatically to save effort!
          setStep(2);
        }, 1200);
      }
    } catch (err) {
      console.error("AI summarization failed:", err);
    } finally {
      setAiLoading(false);
    }
  };

  // Helper to format slot times into Kolkata local time
  const formatLocalTime = (isoString: string) => {
    const d = new Date(isoString);
    return d.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    });
  };

  // Check if slot is in the past
  const isSlotPast = (isoString: string) => {
    return new Date(isoString).getTime() < Date.now();
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      {/* Header & Steps Tracker */}
      <div className="mb-8 text-center">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 mb-2">
          Book Your Diagnostic Session
        </h1>
        <p className="text-slate-600 text-sm max-w-lg mx-auto">
          We believe in transparent, stress-free repairs. Choose a service, find your perfect time, and let our expert technician handle the rest.
        </p>
      </div>

      {/* Elegant Visual Stepper */}
      <div className="mb-10 max-w-md mx-auto">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
          <div className={`flex items-center gap-1.5 ${step >= 1 ? "text-blue-600" : ""}`}>
            <span className={`h-5 w-5 rounded-full flex items-center justify-center border ${step >= 1 ? "bg-blue-600 border-blue-600 text-white" : "border-slate-300"}`}>1</span>
            <span>Service & Triage</span>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-300" />
          <div className={`flex items-center gap-1.5 ${step >= 2 ? "text-blue-600" : ""}`}>
            <span className={`h-5 w-5 rounded-full flex items-center justify-center border ${step >= 2 ? "bg-blue-600 border-blue-600 text-white" : "border-slate-300 bg-white"}`}>2</span>
            <span>Appointment</span>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-300" />
          <div className={`flex items-center gap-1.5 ${step >= 3 ? "text-blue-600" : ""}`}>
            <span className={`h-5 w-5 rounded-full flex items-center justify-center border ${step >= 3 ? "bg-blue-600 border-blue-600 text-white" : "border-slate-300 bg-white"}`}>3</span>
            <span>Information</span>
          </div>
        </div>
        <div className="w-full bg-slate-200 h-1 rounded-full mt-3 overflow-hidden">
          <div 
            className="bg-blue-600 h-full transition-all duration-300 ease-out"
            style={{ width: `${((step - 1) / 2) * 100}%` }}
          />
        </div>
      </div>

      {/* Main Form Box */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8">
        {/* STEP 1: SERVICE TYPE & AI TRIAGE */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-800 mb-1">Select Device Category</h2>
              <p className="text-sm text-slate-500">Choose the device class requiring expert diagnostic intervention.</p>
            </div>

            {formErrors.service && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formErrors.service}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Phone Card */}
              <button
                type="button"
                onClick={() => handleServiceSelect("PHONE")}
                className={`flex flex-col items-start p-5 rounded-xl border text-left transition-all relative ${
                  serviceType === "PHONE"
                    ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/20"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <div className="h-10 w-10 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 mb-4">
                  <Phone className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-800 text-base mb-1">Phone Diagnosis</h3>
                <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                  Physical and software diagnostics for screen, battery, cellular array, motherboard and sensors.
                </p>
                <div className="mt-auto flex items-baseline gap-2">
                  <span className="font-extrabold text-slate-900 text-lg">₹299</span>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">&bull; 30 Mins</span>
                </div>
                <span className="absolute top-4 right-4 bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  Diagnostic Fee
                </span>
              </button>

              {/* Laptop Card */}
              <button
                type="button"
                onClick={() => handleServiceSelect("LAPTOP")}
                className={`flex flex-col items-start p-5 rounded-xl border text-left transition-all relative ${
                  serviceType === "LAPTOP"
                    ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/20"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <div className="h-10 w-10 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600 mb-4">
                  <Laptop className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-800 text-base mb-1">Laptop Diagnosis</h3>
                <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                  Thermals, power rails, storage drive integrity, memory registers, bios and hardware stability assessment.
                </p>
                <div className="mt-auto flex items-baseline gap-2">
                  <span className="font-extrabold text-slate-900 text-lg">₹499</span>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">&bull; 30 Mins</span>
                </div>
                <span className="absolute top-4 right-4 bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  Diagnostic Fee
                </span>
              </button>
            </div>

            {/* AI Callout Banner */}
            {serviceType && (
              <div className="p-5 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex gap-3">
                  <div className="h-9 w-9 rounded-lg bg-blue-600/10 flex items-center justify-center text-blue-600 shrink-0">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">Unsure about the symptoms?</h4>
                    <p className="text-[11px] text-slate-500 max-w-md mt-0.5 leading-relaxed">
                      Consult our **Agentic AI pre-diagnosis expert** to outline potential hardware issues, estimate costs, and draft notes for the technician!
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={startAiTriage}
                  className="w-full sm:w-auto shrink-0 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2 px-4 rounded-lg flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                >
                  <MessageSquare className="h-4 w-4" />
                  Let AI Diagnose
                </button>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="pt-4 flex justify-end">
              <button
                type="button"
                onClick={handleNextToSlots}
                className="bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold py-3 px-6 rounded-xl flex items-center gap-2 transition-colors focus-visible:ring-2 focus-visible:ring-slate-900"
              >
                Find Available Times
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: SCHEDULE SLOT VIEW */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-800 mb-1">Select Appointment Slot</h2>
                <p className="text-sm text-slate-500">Pick a secure, non-overlapping 30-minute repair window.</p>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-slate-500 hover:text-slate-700 text-xs font-bold flex items-center gap-1"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Change Service
              </button>
            </div>

            {formErrors.slot && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formErrors.slot}</span>
              </div>
            )}

            {loadingSlots ? (
              <div className="flex flex-col items-center justify-center py-12 space-y-3">
                <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
                <span className="text-xs text-slate-500">Loading technician availability calendar...</span>
              </div>
            ) : (
              <div className="space-y-6">
                {Object.keys(getGroupedSlots()).length === 0 ? (
                  <div className="text-center py-12 border border-dashed border-slate-200 rounded-xl">
                    <Calendar className="h-8 w-8 text-slate-400 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-slate-700">No slots available</p>
                    <p className="text-xs text-slate-500 mt-1">Check back later or contact support.</p>
                  </div>
                ) : (
                  Object.entries(getGroupedSlots()).map(([dateStr, daySlots]) => (
                    <div key={dateStr} className="space-y-3">
                      <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        {dateStr}
                      </h3>
                      
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {daySlots.map((slot) => {
                          const past = isSlotPast(slot.startTime);
                          const unavailable = slot.isBooked || past;
                          
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              disabled={unavailable}
                              onClick={() => {
                                setSelectedSlotId(slot.id);
                                setFormErrors((prev) => ({ ...prev, slot: "" }));
                              }}
                              className={`flex items-center justify-between p-3 rounded-lg border text-left transition-all ${
                                selectedSlotId === slot.id
                                  ? "border-blue-600 bg-blue-50 text-blue-700 font-semibold shadow-sm ring-1 ring-blue-600"
                                  : unavailable
                                  ? "border-slate-100 bg-slate-50/50 text-slate-400 cursor-not-allowed"
                                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 text-slate-700"
                              }`}
                            >
                              <div className="flex items-center gap-1.5">
                                <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                <span className="text-xs">{formatLocalTime(slot.startTime)}</span>
                              </div>
                              {unavailable && (
                                <div className="flex items-center gap-0.5 text-[10px] font-bold text-slate-400 uppercase">
                                  <Lock className="h-3 w-3 shrink-0" />
                                  <span>{past ? "Past" : "Taken"}</span>
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="pt-4 flex justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-bold py-3 px-6 rounded-xl flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              
              <button
                type="button"
                onClick={handleNextToDetails}
                className="bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold py-3 px-6 rounded-xl flex items-center gap-2 transition-colors"
              >
                Provide Contact Details
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: CONTACT INFORMATION */}
        {step === 3 && (
          <form onSubmit={handleBookingSubmit} className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-800 mb-1">Customer Information</h2>
                <p className="text-sm text-slate-500">Provide fictional contact credentials to generate your private booking.</p>
              </div>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="text-slate-500 hover:text-slate-700 text-xs font-bold flex items-center gap-1"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Change Slot
              </button>
            </div>

            {generalError && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center gap-2">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <span>{generalError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Name Field */}
              <div className="space-y-1.5">
                <label htmlFor="customerName" className="text-xs font-bold text-slate-700 block">
                  Full Name
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                    <User className="h-4 w-4" />
                  </span>
                  <input
                    id="customerName"
                    type="text"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (formErrors.name) setFormErrors((prev) => ({ ...prev, name: "" }));
                    }}
                    placeholder="John Doe"
                    className={`w-full pl-10 pr-3 py-3 rounded-lg border text-sm transition-all focus:outline-none focus:ring-2 ${
                      formErrors.name
                        ? "border-red-300 focus:ring-red-100"
                        : "border-slate-200 focus:ring-blue-100 focus:border-blue-500"
                    }`}
                  />
                </div>
                {formErrors.name && <p className="text-[10px] font-semibold text-red-500">{formErrors.name}</p>}
              </div>

              {/* Email Field */}
              <div className="space-y-1.5">
                <label htmlFor="customerEmail" className="text-xs font-bold text-slate-700 block">
                  Email Address
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                    <Mail className="h-4 w-4" />
                  </span>
                  <input
                    id="customerEmail"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => {
                      setCustomerEmail(e.target.value);
                      if (formErrors.email) setFormErrors((prev) => ({ ...prev, email: "" }));
                    }}
                    placeholder="john@example.com"
                    className={`w-full pl-10 pr-3 py-3 rounded-lg border text-sm transition-all focus:outline-none focus:ring-2 ${
                      formErrors.email
                        ? "border-red-300 focus:ring-red-100"
                        : "border-slate-200 focus:ring-blue-100 focus:border-blue-500"
                    }`}
                  />
                </div>
                {formErrors.email && <p className="text-[10px] font-semibold text-red-500">{formErrors.email}</p>}
              </div>
            </div>

            {/* Issue Description Area */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label htmlFor="issueDescription" className="text-xs font-bold text-slate-700">
                  Describe the Issue (Optional)
                </label>
                {aiSummaryApplied && (
                  <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                    <Sparkles className="h-3 w-3" />
                    AI Pre-Filled
                  </span>
                )}
              </div>
              <textarea
                id="issueDescription"
                rows={4}
                value={issueDescription}
                onChange={(e) => setIssueDescription(e.target.value)}
                placeholder="e.g. My screen is completely black when I try to turn it on, but I still hear notifications..."
                className="w-full p-3 rounded-lg border border-slate-200 text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500"
              />
            </div>

            {/* Booking Summary Box */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-2.5">
              <h4 className="font-bold text-slate-800 uppercase tracking-wide text-[10px]">Booking Summary</h4>
              <div className="grid grid-cols-2 gap-3 text-slate-600">
                <div>
                  Service: <span className="font-semibold text-slate-800">{serviceType === "PHONE" ? "Phone Diagnosis" : "Laptop Diagnosis"}</span>
                </div>
                <div>
                  Duration: <span className="font-semibold text-slate-800">30 minutes</span>
                </div>
                <div>
                  Kolkata Time: <span className="font-semibold text-slate-800">
                    {slots.find((s) => s.id === selectedSlotId) 
                      ? formatLocalTime(slots.find((s) => s.id === selectedSlotId)!.startTime) 
                      : "Unselected"}
                  </span>
                </div>
                <div>
                  Diagnostic Fee: <span className="font-bold text-blue-600">{serviceType === "PHONE" ? "₹299" : "₹499"}</span>
                </div>
              </div>
            </div>

            {/* Navigation & Submit Buttons */}
            <div className="pt-4 flex justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                disabled={submitting}
                className="border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-bold py-3 px-6 rounded-xl flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              
              <button
                type="submit"
                disabled={submitting}
                className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold py-3 px-8 rounded-xl flex items-center gap-2 shadow-md transition-colors disabled:opacity-55 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Locking Slot...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Confirm Booking
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* AI PRE-DIAGNOSIS CHAT DRAWER */}
      {aiChatOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm">
          <div className="w-full max-w-md h-full bg-white shadow-2xl flex flex-col animate-slide-in">
            {/* Drawer Header */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
                  <Sparkles className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-800">Rove AI Pre-Diagnosis</h3>
                  <span className="text-[10px] text-slate-500 font-medium flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                    Llama 3 Active Support
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAiChatOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-xs font-bold h-7 w-7 rounded-full bg-slate-200/50 flex items-center justify-center"
              >
                &times;
              </button>
            </div>

            {/* Chat Messages Log */}
            <div className="flex-grow p-4 overflow-y-auto space-y-4 bg-slate-50/50">
              {aiMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl p-3.5 text-xs leading-relaxed shadow-sm ${
                      msg.role === "user"
                        ? "bg-blue-600 text-white rounded-br-none"
                        : "bg-white text-slate-800 border border-slate-100 rounded-bl-none"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}
              {aiLoading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-slate-100 rounded-2xl rounded-bl-none p-3.5 shadow-sm text-slate-500 text-xs flex items-center gap-2">
                    <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />
                    Analyzing symptoms...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* AI Call-To-Action (Summarize) Panel */}
            {aiMessages.filter((m) => m.role === "user").length >= 2 && (
              <div className="p-3 bg-blue-50/80 border-t border-blue-100/50 flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-500 text-[10px] leading-snug">
                  We have enough details! Apply AI assessment to pre-fill notes and continue.
                </span>
                <button
                  type="button"
                  onClick={applyAiSummary}
                  disabled={aiLoading}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold px-3.5 py-1.5 rounded-lg shrink-0 flex items-center gap-1 shadow-sm disabled:opacity-50"
                >
                  Apply & Continue
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            )}

            {/* Chat Input Bar */}
            <form onSubmit={handleSendAiMessage} className="p-4 border-t border-slate-100 bg-white">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  placeholder="Describe symptons (e.g. charging port feels loose)"
                  className="flex-grow p-2.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
                <button
                  type="submit"
                  disabled={!aiInput.trim() || aiLoading}
                  className="bg-slate-900 hover:bg-slate-800 text-white p-2.5 rounded-lg shrink-0 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONCURRENCY CONFLICT RECOVERY OVERLAY */}
      {conflictError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white border border-slate-200 shadow-2xl rounded-2xl max-w-md w-full p-6 text-center animate-scale-up">
            <div className="h-12 w-12 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Appointment Slot Taken!</h3>
            <p className="text-xs text-slate-500 leading-relaxed mb-6">
              Ah! Another customer just finalized booking the slot you selected. 
              Don't worry, **we have saved your name, email, and diagnostic notes**. 
              Please choose a different appointment slot to finalize your reservation.
            </p>
            <div className="space-y-3">
              <button
                type="button"
                onClick={async () => {
                  setConflictError(false);
                  setSelectedSlotId(null);
                  setStep(2); // Send back to schedule selection
                  await fetchSlots(); // Refresh schedule
                }}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold py-3 px-4 rounded-xl shadow-sm transition-colors"
              >
                Choose Another Slot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}