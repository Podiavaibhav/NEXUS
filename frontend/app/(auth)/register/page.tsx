import { Instrument_Sans, Instrument_Serif } from "next/font/google";
import { RegisterForm } from "./register-form";
import "../login/login.css";

export const metadata = { title: "Create account — NEXUS Commerce" };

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

export default function RegisterPage() {
  return <RegisterForm fontClassName={`${sans.variable} ${serif.variable}`} />;
}
