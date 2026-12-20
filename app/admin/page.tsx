import type { Metadata } from "next";
import AdminPageClient from "./admin-page-client";
import "./planner.css";
import "./social-feed.css";
export const metadata: Metadata = {
  title: "Соцмережі й задачі · GimmeJob",
  robots: { index: false, follow: false },
};
export default function AdminPage() {
  return <AdminPageClient />;
}
