export const DESIGN_OPTIONS = [
  { value: "old", label: "Old" },
  { value: "new", label: "New" },
  { value: "technical", label: "Technical" },
] as const;

export type DesignMode = (typeof DESIGN_OPTIONS)[number]["value"];

export const DEFAULT_DESIGN_MODE: DesignMode = "new";
export const DESIGN_STORAGE_KEY = "gimmejob-design";

const designModes = DESIGN_OPTIONS.map(({ value }) => value);

export function normalizeDesignMode(value: string | null | undefined): DesignMode {
  return designModes.find((mode) => mode === value) ?? DEFAULT_DESIGN_MODE;
}

export const designModeBootstrap = `
(() => {
  let stored;
  try {
    stored = window.localStorage.getItem(${JSON.stringify(DESIGN_STORAGE_KEY)});
  } catch {
    // Storage can be disabled for this document.
  }
  document.documentElement.dataset.design = ${JSON.stringify(designModes)}.includes(stored)
    ? stored
    : ${JSON.stringify(DEFAULT_DESIGN_MODE)};
})();
`;
