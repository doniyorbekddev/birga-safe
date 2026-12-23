import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { IncidentProvider } from "@/context/IncidentContext";
import { AuthProvider } from "@/context/AuthContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageTransition } from "@/components/PageTransition";

export const metadata: Metadata = {
  title: "Birga Safe — AI Situatsion Markaz | Toshkent",
  description:
    "Toshkent shahri va mahallalari uchun prediktiv xavfsizlik, issiqlik xaritasi va 3 soniyali AI-xabarlar yagona situatsion markazi.",
  keywords: [
    "Birga Safe",
    "Toshkent",
    "AI Situatsion Markaz",
    "xavfsizlik xaritasi",
    "prediktiv monitoring",
  ],
  openGraph: {
    title: "Birga Safe — AI Situatsion Markaz | Toshkent",
    description:
      "Toshkent shahri bo'ylab real vaqt rejimidagi AI xavfsizlik monitoringi va tezkor xabarlar tizimi.",
    type: "website",
    locale: "uz_UZ",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz" className="dark">
      <body className="relative min-h-screen bg-[#0B0F19] text-gray-100 font-sans antialiased selection:bg-[#3B82F6]/30 selection:text-white">
        {/* Subtle Animated Command-Center Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden"
        >
          <div className="animate-ambient-float absolute -top-40 -left-32 h-[420px] w-[420px] rounded-full bg-[#3B82F6]/10 blur-[120px]" />
          <div
            className="animate-ambient-float absolute top-1/3 -right-36 h-[380px] w-[380px] rounded-full bg-[#10B981]/8 blur-[120px]"
            style={{ animationDelay: "-5s" }}
          />
        </div>

        <LanguageProvider>
          <AuthProvider>
            <IncidentProvider>
              <div className="flex min-h-screen flex-col">
                <Navbar />
                <main className="flex-1">
                  <PageTransition>{children}</PageTransition>
                </main>
                <Footer />
              </div>
            </IncidentProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
