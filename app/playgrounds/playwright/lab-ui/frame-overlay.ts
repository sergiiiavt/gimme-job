import { OVERLAY_ATTRIBUTE } from "../lab/dom";

export type HighlightKind = "match" | "target" | "focus" | "pick";
export type Highlight = { element: Element; kind: HighlightKind; label?: string };

const BOX_STYLE: Record<HighlightKind, string> = {
  match: "background:rgba(40,75,164,.13);outline:2px solid #284ba4;outline-offset:0;border-radius:3px;",
  target: "outline:2px dashed #c2410c;outline-offset:3px;border-radius:5px;",
  focus: "background:rgba(40,75,164,.3);outline:3px solid #142a66;border-radius:3px;",
  pick: "background:rgba(190,24,93,.14);outline:2px solid #be185d;border-radius:3px;",
};

const LABEL_STYLE: Record<HighlightKind, string> = {
  match: "background:#284ba4;color:#fff;",
  target: "background:#c2410c;color:#fff;",
  focus: "background:#142a66;color:#fff;",
  pick: "background:#be185d;color:#fff;",
};

function overlayRoot(doc: Document) {
  let root = doc.querySelector(`[${OVERLAY_ATTRIBUTE}]`) as HTMLElement | null;
  if (!root && doc.body) {
    root = doc.createElement("div");
    root.setAttribute(OVERLAY_ATTRIBUTE, "");
    root.setAttribute("aria-hidden", "true");
    root.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none;";
    doc.body.append(root);
  }
  return root;
}

/** Draws locator highlights inside the practice page, like Playwright's own highlight. */
export function drawHighlights(doc: Document, highlights: readonly Highlight[], tooltip?: { element: Element; text: string }) {
  const root = overlayRoot(doc);
  if (!root) return;
  root.replaceChildren();
  const win = doc.defaultView;
  const scrollX = win?.scrollX ?? 0;
  const scrollY = win?.scrollY ?? 0;
  for (const { element, kind, label } of highlights) {
    if (!element.isConnected) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    const box = doc.createElement("div");
    box.style.cssText = `position:absolute;left:${rect.left + scrollX}px;top:${rect.top + scrollY}px;width:${rect.width}px;height:${rect.height}px;box-sizing:border-box;${BOX_STYLE[kind]}`;
    if (label) {
      const chip = doc.createElement("span");
      chip.textContent = label;
      chip.style.cssText = `position:absolute;left:-2px;top:-17px;font:600 10px/15px system-ui,sans-serif;padding:0 5px;border-radius:3px;white-space:nowrap;${LABEL_STYLE[kind]}`;
      if (rect.top < 17) chip.style.top = "0";
      box.append(chip);
    }
    root.append(box);
  }
  if (tooltip?.element.isConnected) {
    const rect = tooltip.element.getBoundingClientRect();
    const tip = doc.createElement("div");
    tip.textContent = tooltip.text;
    const viewportWidth = win?.innerWidth ?? 400;
    const maxWidth = Math.max(120, Math.min(290, viewportWidth - 8));
    const left = Math.max(scrollX + 4, Math.min(rect.left + scrollX, scrollX + viewportWidth - maxWidth - 4));
    const below = rect.bottom + 6 + 40 < (win?.innerHeight ?? 600);
    tip.style.cssText = `position:absolute;left:${left}px;top:${below ? rect.bottom + scrollY + 6 : rect.top + scrollY - 34}px;width:max-content;max-width:${maxWidth}px;box-sizing:border-box;padding:5px 8px;border-radius:5px;background:#16181d;color:#f4f5f7;font:12px/1.35 ui-monospace,SFMono-Regular,Consolas,monospace;box-shadow:0 6px 18px rgba(0,0,0,.25);overflow-wrap:anywhere;white-space:normal;`;
    root.append(tip);
  }
}

export function clearHighlights(doc: Document) {
  doc.querySelector(`[${OVERLAY_ATTRIBUTE}]`)?.replaceChildren();
}
