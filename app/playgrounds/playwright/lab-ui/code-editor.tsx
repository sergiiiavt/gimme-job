"use client";

import { useMemo, useRef, type KeyboardEvent } from "react";
import { highlightInterviewCode, type InterviewCodeToken } from "../../../interview-code-highlighting";
import type { Syntax } from "../lab/syntax";
import styles from "../playwright-playground.module.css";

type Line = { tokens: InterviewCodeToken[]; start: number; end: number };

function splitLines(source: string, syntax: Syntax): Line[] {
  const tokens = highlightInterviewCode(source, syntax === "python" ? "python" : "typescript");
  const lines: Line[] = [{ tokens: [], start: 0, end: 0 }];
  let offset = 0;
  for (const token of tokens) {
    const parts = token.text.split("\n");
    parts.forEach((part, index) => {
      if (index > 0) {
        lines.at(-1)!.end = offset;
        offset += 1;
        lines.push({ tokens: [], start: offset, end: offset });
      }
      if (part) lines.at(-1)!.tokens.push({ text: part, color: token.color });
      offset += part.length;
    });
  }
  lines.at(-1)!.end = offset;
  return lines;
}

export function CodeEditor({ value, syntax, label, readOnly, activeRange, errorRanges, onChange, onCaret, onRun }: Readonly<{
  value: string;
  syntax: Syntax;
  label: string;
  readOnly?: boolean;
  activeRange?: { start: number; end: number };
  errorRanges?: readonly { start: number; end: number }[];
  onChange?: (value: string) => void;
  onCaret?: (offset: number) => void;
  onRun?: () => void;
}>) {
  const overlay = useRef<HTMLPreElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const lines = useMemo(() => splitLines(value, syntax), [value, syntax]);

  const syncScroll = (target: HTMLTextAreaElement) => {
    if (overlay.current) {
      overlay.current.scrollTop = target.scrollTop;
      overlay.current.scrollLeft = target.scrollLeft;
    }
    if (gutter.current) gutter.current.scrollTop = target.scrollTop;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      onRun?.();
    }
  };

  const inRange = (line: Line, range?: { start: number; end: number }) => Boolean(range && line.start <= range.end && line.end >= range.start);

  return (
    <div className={styles.editor} data-readonly={readOnly ? "true" : undefined}>
      <div className={styles.gutter} ref={gutter} aria-hidden="true">
        {lines.map((line, index) => (
          <span key={line.start} data-active={inRange(line, activeRange) ? "true" : undefined}>{index + 1}</span>
        ))}
      </div>
      <div className={styles.editorBody}>
        <pre className={styles.editorOverlay} ref={overlay} aria-hidden="true">
          {lines.map((line) => (
            <span
              className={styles.editorLine}
              key={line.start}
              data-active={inRange(line, activeRange) ? "true" : undefined}
              data-error={errorRanges?.some((range) => inRange(line, range)) ? "true" : undefined}
            >
              {line.tokens.map((token, index) => <span key={index} style={token.color ? { color: token.color } : undefined}>{token.text}</span>)}
              {"\n"}
            </span>
          ))}
        </pre>
        <textarea
          aria-label={label}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          className={styles.editorInput}
          onChange={(event) => {
            onChange?.(event.target.value);
            onCaret?.(event.target.selectionStart);
          }}
          onKeyDown={onKeyDown}
          onKeyUp={(event) => onCaret?.(event.currentTarget.selectionStart)}
          onMouseUp={(event) => onCaret?.(event.currentTarget.selectionStart)}
          onScroll={(event) => syncScroll(event.currentTarget)}
          readOnly={readOnly}
          spellCheck={false}
          value={value}
          wrap="off"
        />
      </div>
    </div>
  );
}
