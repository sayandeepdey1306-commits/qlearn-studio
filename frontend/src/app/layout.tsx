import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Inter } from "next/font/google";
import "./globals.css";
import ActivityHeartbeat from "@/components/ActivityHeartbeat";
import CookieConsent from "@/components/CookieConsent";
import AppShell from "@/components/Navbar";
import PwaRegister from "@/components/PwaRegister";
import QuantumBackdrop from "@/components/QuantumBackdrop";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://qlearn-ai-web.vercel.app"),
  title: {
    default: "QLearn AI — Quantum Computing Workbench",
    template: "%s | QLearn AI",
  },
  description:
    "Precision interactive quantum computing learning and Qiskit Aer simulation workbench with 3D Bloch visuals, canonical Circuit IR v1, AST-safe Code Lab, and grounded QT mentoring.",
  manifest: "/manifest.json",
  openGraph: {
    type: "website",
    siteName: "QLearn AI",
    title: "QLearn AI — Quantum Computing Workbench",
    description:
      "Learn qubits, superposition, entanglement, and quantum algorithms with real Qiskit Aer simulations and interactive 3D visuals.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "QLearn AI quantum computing workbench" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "QLearn AI — Quantum Computing Workbench",
    description:
      "Interactive 3D quantum computing modules, Circuit Lab, Code Lab, and grounded QT tutoring.",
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
  themeColor: "#040711",
};

const themeInitScript = `try{var t=localStorage.getItem('qlearn-theme-v2');if(t==='light'){document.documentElement.classList.add('light');document.documentElement.classList.remove('dark');}else{document.documentElement.classList.add('dark');document.documentElement.classList.remove('light');}}catch(e){document.documentElement.classList.add('dark');}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${inter.variable} ${plexMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-canvas cryo-grid-bg text-ink antialiased">
        <QuantumBackdrop />
        <PwaRegister />
        <ActivityHeartbeat />
        <div className="relative z-10">
          <AppShell>{children}</AppShell>
        </div>
        <CookieConsent />
      </body>
    </html>
  );
}
