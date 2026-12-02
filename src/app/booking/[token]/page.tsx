"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Calendar,
  Clock,
  User,
  Mail,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  Trash2,
  ChevronLeft,
  Lock,
  ExternalLink,
  ClipboardCheck,
  ClipboardList
} from "lucide-react";

interface AppointmentSlot {
  id: string;
  startTime: string;
  endTime: string;
  isBooked: boolean;
}

interface Booking {
  id: string;
  privateToken: string;
  serviceType: string;
  servicePrice: number;
  serviceDuration: number;
  customerName: string;
  customerEmail: string;
  issueDescription: string;
  aiDiagnosticNotes: string | null;
  status: string;
  appointmentSlot: AppointmentSlot;
}

export default function PrivateBookingView() {
  const params = useParams();
  const router = useRouter();
  const token = params?.token as string;

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [cancelling, setCancelling] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (token) {
      fetchBookingDetails();
    }
  }, [token]);

  const fetchBookingDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/bookings/${token}`);
      const data = await res.json();
      
      if (res.ok && data.success) {
        setBooking(data.booking);
      } else {
        setError(data.error || "We could not find a booking matching this private link.");
      }
    } catch (err) {
      setError("Could not connect to server. Please verify your connection.");
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBooking = async () => {
    if (!window.confirm("Are you absolutely sure you want to cancel this booking? This will immediately release your appointment slot for other customers.")) {
      return;
    }

    try {
      setCancelling(true);
      setError(null);

      const res = await fetch(`/api/bookings/${token}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CANCEL" })
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setBooking(data.booking);
      } else {
        alert(data.error || "Failed to cancel the booking.");
      }
    } catch (err) {
      alert("A network error occurred. Please try again.");
    } finally {
      setCancelling(false);
    }
  };

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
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

  const formatLocalDate = (isoString: string) => {
    const d = new Date(isoString);
    return d.toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  };

  // Check if slot is in the past
  const isSlotPast = (isoString: string) => {
    return new Date(isoString).getTime() < Date.now();
  };

  if (loading) {
    return (
      <div className="flex-grow flex flex-col items-center justify-center py-24 space-y-3 bg-slate-50">
        <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
        <span className="text-xs text-slate-500 font-medium">Retrieving private booking details...</span>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="flex-grow container mx-auto px-4 py-16 max-w-md flex flex-col justify-center bg-slate-50">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm text-center">
          <div className="h-12 w-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
            <XCircle className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">Access Error</h3>
          <p className="text-xs text-slate-500 leading-relaxed mb-6">
            {error || "The private booking link is invalid or has expired."}
          </p>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold py-3 rounded-xl transition-colors"
          >
            Go back to Booking Form
          </button>
        </div>
      </div>
    );
  }

  const isCancelled = booking.status === "CANCELLED";
  const past = isSlotPast(booking.appointmentSlot.startTime);
  const canCancel = !isCancelled && !past;

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      {/* Back button */}
      <button
        type="button"
        onClick={() => router.push("/")}
        className="mb-6 text-slate-500 hover:text-slate-700 text-xs font-bold flex items-center gap-1 transition-colors"
      >
        <ChevronLeft className="h-4 w-4" />
        Book another repair
      </button>

      {/* Confirmation Card */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden mb-6">
        {/* Header Status Bar */}
        <div className={`p-6 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
          isCancelled 
            ? "bg-red-50/50" 
            : "bg-emerald-50/50"
        }`}>
          <div className="flex items-center gap-3">
            <div className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${
              isCancelled 
                ? "bg-red-100 text-red-600" 
                : "bg-emerald-100 text-emerald-600"
            }`}>
              {isCancelled ? (
                <XCircle className="h-5 w-5" />
              ) : (
                <CheckCircle2 className="h-5 w-5" />
              )}
            </div>
            <div>
              <span className={`text-[10px] font-extrabold uppercase tracking-widest ${
                isCancelled ? "text-red-700" : "text-emerald-700"
              }`}>
                Booking Status
              </span>
              <h2 className="text-xl font-extrabold text-slate-900 tracking-tight leading-none mt-1">
                {isCancelled ? "Booking Cancelled" : "Booking Confirmed"}
              </h2>
            </div>
          </div>
          
          <div className="flex flex-col items-start sm:items-end">
            <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
              Diagnostic Fee
            </span>
            <span className="font-extrabold text-lg text-slate-900 mt-0.5">
              ₹{booking.servicePrice}
            </span>
          </div>
        </div>

        {/* Dynamic Warning for Cancelled */}
        {isCancelled && (
          <div className="px-6 pt-5">
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Slot released.</span> This appointment is now available for other customers. If you cancelled by accident, please book a new session.
              </div>
            </div>
          </div>
        )}

        {/* Content Details */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Scheduling Details */}
          <div className="p-5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-4">
            <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Appointment Schedule
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider">Date</span>
                <span className="text-slate-800 font-semibold text-sm">
                  {formatLocalDate(booking.appointmentSlot.startTime)}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider">Time (Kolkata IST)</span>
                <span className="text-slate-800 font-semibold text-sm flex items-center gap-1.5 mt-0.5">
                  <Clock className="h-4 w-4 text-slate-400" />
                  {formatLocalTime(booking.appointmentSlot.startTime)} - {formatLocalTime(booking.appointmentSlot.endTime)}
                </span>
              </div>
            </div>
          </div>

          {/* Customer Credentials */}
          <div className="space-y-4">
            <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
              <User className="h-3.5 w-3.5" />
              Customer Details
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-slate-400 shrink-0" />
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold tracking-wider">Customer Name</span>
                  <span className="text-slate-800 font-semibold">{booking.customerName}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-slate-400 shrink-0" />
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold tracking-wider">Email Address</span>
                  <span className="text-slate-800 font-semibold">{booking.customerEmail}</span>
                </div>
              </div>
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Diagnostic notes & descriptions */}
          <div className="space-y-4">
            <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
              <ClipboardList className="h-3.5 w-3.5" />
              Triage Notes
            </h3>

            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold tracking-wider mb-1">
                {booking.aiDiagnosticNotes ? "AI Diagnostic Assessment" : "Customer Description"}
              </span>
              <div className="p-4 bg-blue-50/30 border border-blue-100/60 rounded-xl text-xs text-slate-700 leading-relaxed font-mono whitespace-pre-line">
                {booking.issueDescription}
              </div>
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Secure Private link Copy panel */}
          <div className="p-4 border border-blue-100 bg-blue-50/50 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <div className="font-bold text-slate-800 flex items-center gap-1">
                <Lock className="h-3.5 w-3.5 text-blue-600" />
                Secure Private Link
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed max-w-sm">
                Bookmark or copy this link. There are no account log-ins; this token alone provides secure access to cancel or review your repair status.
              </p>
            </div>
            
            <button
              type="button"
              onClick={handleCopyLink}
              className="bg-white hover:bg-slate-50 text-blue-600 border border-blue-200 text-xs font-bold py-2 px-4 rounded-lg flex items-center justify-center gap-1.5 shadow-sm shrink-0 transition-colors"
            >
              {copied ? (
                <>
                  <ClipboardCheck className="h-4 w-4" />
                  Copied Link!
                </>
              ) : (
                <>
                  <ExternalLink className="h-4 w-4" />
                  Copy Link
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Action / Cancellation Panel */}
      {canCancel && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-800">Need to reschedule?</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              You can cancel this diagnostic appointment immediately at no fee, freeing the slot for other customers.
            </p>
          </div>
          
          <button
            type="button"
            onClick={handleCancelBooking}
            disabled={cancelling}
            className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white text-xs font-bold py-3 px-6 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
          >
            {cancelling ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Cancelling...
              </>
            ) : (
              <>
                <Trash2 className="h-4 w-4" />
                Cancel Appointment
              </>
            )}
          </button>
        </div>
      )}

      {/* In past info banner */}
      {past && !isCancelled && (
        <div className="bg-slate-100 border border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-500">
          This appointment was scheduled for the past and cannot be cancelled or modified online. Please contact shop coordinators if there are any issues.
        </div>
      )}
    </div>
  );
}