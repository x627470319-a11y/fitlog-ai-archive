import type { Metadata } from "next";
import { GymPrototype } from "@/features/gym/GymPrototype";

export const metadata: Metadata = { title: { absolute: "我的训练馆 · 燃记 FitLog" } };

export default function GymPage() {
  return <GymPrototype />;
}
