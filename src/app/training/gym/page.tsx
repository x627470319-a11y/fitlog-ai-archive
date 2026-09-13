import type { Metadata } from "next";
import { GymPrototype } from "@/features/gym/GymPrototype";

export const metadata: Metadata = { title: "我的训练馆 · 燃记 Fitlog" };

export default function GymPage() {
  return <GymPrototype />;
}
