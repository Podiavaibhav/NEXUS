import { Suspense } from "react";
import { Instrument_Sans, Instrument_Serif } from "next/font/google";
import { LoginForm } from "./login-form";
import "./login.css";

export const metadata = { title: "Sign in — NEXUS Commerce" };

const sans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-login-sans",
  display: "swap",
});

const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: "italic",
  variable: "--font-login-serif",
  display: "swap",
});

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm fontClassName={`${sans.variable} ${serif.variable}`} />
    </Suspense>
  );
}
