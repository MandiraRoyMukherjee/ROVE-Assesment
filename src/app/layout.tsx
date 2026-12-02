import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rove - Effortless Device Repair Booking",
  description: "Experience premium, transparent, and seamless diagnostics booking for your phone or laptop with real-time slot selection and secure tracking.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0" />
      </head>
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-blue-100 selection:text-blue-900">
        <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/80 backdrop-blur-md">
          <div className="container mx-auto px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold tracking-tight text-lg">
                R
              </div>
              <span className="font-bold text-xl tracking-tight text-slate-800">
                Rove <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100 ml-1">Diagnostics</span>
              </span>
            </div>
            <div className="text-xs text-slate-500 font-medium">
              Shop Timezone: <span className="text-slate-800 font-semibold">Asia/Kolkata (IST)</span>
            </div>
          </div>
        </header>

        <main className="flex-grow flex flex-col">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white py-6">
          <div className="container mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div>
              &copy; {new Date().getFullYear()} Rove Diagnostics. Fictional repair booking experience.
            </div>
            <div className="flex gap-4">
              <span>No Account Needed</span>
              <span>&bull;</span>
              <span>Secure Private Link Access</span>
              <span>&bull;</span>
              <span className="font-semibold text-blue-600">Made with IBM Bob</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}