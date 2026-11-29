import type { Metadata } from "next";
import Planner from "./planner";
import "./planner.css";
export const metadata: Metadata = {
  title: "AI-планувальник · GimmeJob",
  robots: { index: false, follow: false },
};
export default function AdminPage() {
  return <Planner />;
}
