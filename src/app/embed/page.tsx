import type { Metadata } from "next";
import { publicQuestions } from "@/config";
import Consent from "@/app/Consent";
import Quiz from "@/app/Quiz";
import { env } from "@/config/env";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

/** The questions alone, for the box on the lander. public/embed.js puts this page in an iframe. */
export default function Embed() {
  return <div className="embed"><Quiz questions={publicQuestions()} consent={<Consent />} embed confirmationUrl={env.confirmationUrl} /></div>;
}
