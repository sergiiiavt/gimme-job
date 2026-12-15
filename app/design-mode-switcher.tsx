"use client";

import { useSyncExternalStore } from "react";
import {
  DEFAULT_DESIGN_MODE,
  DESIGN_OPTIONS,
  DESIGN_STORAGE_KEY,
  normalizeDesignMode,
  type DesignMode,
} from "./design-mode";

const CHANGE_EVENT = "gimmejob:design-change";

function currentMode(): DesignMode {
  return normalizeDesignMode(document.documentElement.dataset.design);
}

function subscribe(onChange: () => void) {
  document.addEventListener(CHANGE_EVENT, onChange);
  return () => document.removeEventListener(CHANGE_EVENT, onChange);
}

function selectMode(mode: DesignMode) {
  document.documentElement.dataset.design = mode;

  try {
    window.localStorage.setItem(DESIGN_STORAGE_KEY, mode);
  } catch {
    // Switching remains available even when persistent storage is blocked.
  }

  document.dispatchEvent(new Event(CHANGE_EVENT));
}

export default function DesignModeSwitcher() {
  const selected = useSyncExternalStore(subscribe, currentMode, () => DEFAULT_DESIGN_MODE);

  return (
    <div aria-label="Site design" className="design-mode-switcher" role="group">
      <span>Design</span>
      {DESIGN_OPTIONS.map(({value, label}) => (
        <button aria-pressed={selected === value} data-design-option={value} key={value} onClick={() => selectMode(value)} type="button">
          {label}
        </button>
      ))}
    </div>
  );
}
