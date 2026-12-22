import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { IncidentProvider } from "@/context/IncidentContext";
import { AuthProvider } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Birga Safe — AI Situatsion Markaz | Toshkent",
  description:
    "Toshkent shahri va mahallalari uchun prediktiv xavfsizlik va tezkor AI-xabarlar yagona situatsion markazi.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz" className="dark">
      <body className="min-h-screen bg-[#0B0F19] text-gray-100 font-sans antialiased selection:bg-[#3B82F6]/30 selection:text-white">
        <AuthProvider>
          <IncidentProvider>
            <div className="flex min-h-screen flex-col">
              <Navbar />
              <main className="flex-1">{children}</main>
            </div>
          </IncidentProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
