import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeContext";
import ChatBotLoader from "@/components/ChatBotLoader";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "ANURADHA CONSTRUCTION | Building Dreams. Creating Landmarks.",
  description:
    "Thoughtfully designed spaces, inspired architecture, and a vision for better living. Experience our flagship developments and signature architectural residences.",
  keywords: [
    "Anuradha Construction",
    "Luxury Architecture",
    "Architectural Walkthrough",
    "Gated Communities",
    "Villas",
    "Sky Mansions",
    "Real Estate Developments",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
      </head>
      <body className="antialiased bg-[#06101E] text-white selection:bg-gold-500 selection:text-navy-950 font-sans">
        <ThemeProvider>
          {children}
          <ChatBotLoader />
        </ThemeProvider>
      </body>
    </html>
  );
}
