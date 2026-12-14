import { publicQuestions } from "@/config";
import Consent from "@/app/Consent";
import Quiz from "@/app/Quiz";

export const dynamic = "force-dynamic";

export default function Home() {
  return <Quiz questions={publicQuestions()} consent={<Consent />} />;
}
