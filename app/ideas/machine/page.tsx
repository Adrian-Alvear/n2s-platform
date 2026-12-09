import { Machine } from "./machine";

export const metadata = { title: "Problem → product" };

/** Concept 1 — a scroll-driven pipeline. See ./machine.tsx. */
export default function MachinePage() {
  return <Machine />;
}
