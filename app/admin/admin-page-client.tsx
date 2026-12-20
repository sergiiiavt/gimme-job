"use client";
import { useState } from "react";
import Planner from "./planner";
import SocialFeed from "./social-feed-page-client";

type Tab = "feed" | "tasks";
function tabFromUrl(): Tab {
  if (typeof window === "undefined") return "feed";
  return new URLSearchParams(window.location.search).get("tab") === "tasks" ? "tasks" : "feed";
}

/** /admin opens on the social feed; the general task planner stays one tab away at ?tab=tasks. */
export default function AdminPageClient() {
  const [tab, setTab] = useState<Tab>(tabFromUrl);
  function choose(next: Tab) {
    setTab(next);
    const url = new URL(window.location.href);
    if (next === "tasks") url.searchParams.set("tab", "tasks");
    else url.searchParams.delete("tab");
    url.hash = "";
    window.history.replaceState(null, "", url);
  }
  return (
    <>
      <nav className="adm-tabs" aria-label="Розділи адмінки">
        <button type="button" aria-pressed={tab === "feed"} onClick={() => choose("feed")}>
          Стрічка
        </button>
        <button type="button" aria-pressed={tab === "tasks"} onClick={() => choose("tasks")}>
          Задачі
        </button>
      </nav>
      {tab === "feed" ? <SocialFeed /> : <Planner />}
    </>
  );
}
