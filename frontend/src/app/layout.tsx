import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Lora, Source_Sans_3 } from "next/font/google";
import "./globals.css";
import ActivityHeartbeat from "@/components/ActivityHeartbeat";
import CookieConsent from "@/components/CookieConsent";
import AppShell from "@/components/Navbar";
import PwaRegister from "@/components/PwaRegister";

const lora = Lora({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-heading",
});

const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://qlearn-ai-web.vercel.app"),
  title: {
    default: "QLearn AI: Quantum Computing Learning Platform",
    template: "%s | QLearn AI",
  },
  description:
    "Interactive quantum computing learning modules, Qiskit Aer circuit simulation, AST-validated code practice, and grounded tutoring in your browser.",
  manifest: "/manifest.json",
  openGraph: {
    type: "website",
    siteName: "QLearn AI",
    title: "QLearn AI: Quantum Computing Learning Platform",
    description:
      "Learn qubits, superposition, entanglement, and quantum algorithms with real Qiskit Aer simulations.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "QLearn AI quantum computing learning platform" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "QLearn AI: Quantum Computing Learning Platform",
    description:
      "Interactive quantum computing modules, Circuit Lab, Code Lab, and grounded tutoring.",
    images: ["/og-image.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/icon-192.png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#7a1c2b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${lora.variable} ${sourceSans.variable} ${plexMono.variable}`}
    >
      <body className="min-h-screen bg-canvas text-ink antialiased">
        <PwaRegister />
        <ActivityHeartbeat />
        <AppShell>{children}</AppShell>
        <CookieConsent />
      </body>
    </html>
  );
}
