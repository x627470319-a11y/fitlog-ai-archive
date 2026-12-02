import { redirect } from "next/navigation";
import { TrainingRecords } from "./TrainingRecords";
import { recordDateError } from "@/lib/shared/limits";

export default async function TrainingPage({ searchParams }: {
  searchParams: Promise<{ date?: string; from?: string }>;
}) {
  const { date, from } = await searchParams;
  if (from === "plan") redirect("/plan?from=plan#training-form");
  return <TrainingRecords requestedDate={typeof date === "string" && !recordDateError(date) ? date : undefined} />;
}
