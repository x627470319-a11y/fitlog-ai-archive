"use client";
import { Fragment, useLayoutEffect, useRef } from "react";

function DosePart({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let container = el.parentElement;
    while (container && getComputedStyle(container).display === "inline") container = container.parentElement;
    if (!container) return;
    const parent = container;
    const measure = () => {
      el.style.whiteSpace = "nowrap";
      const cs = getComputedStyle(parent);
      const available = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (available > 0 && el.getBoundingClientRect().width > available + 0.5) {
        el.style.whiteSpace = "normal";
        el.style.overflowWrap = "break-word";
      } else {
        el.style.removeProperty("overflow-wrap");
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [text]);
  return <span ref={ref} className="pg-dose-part" style={{ whiteSpace: "nowrap" }}>{text}</span>;
}

/** Keep each dosage phrase together and move separators to the following line when wrapping. */
export function DoseSegments({ text }: { text: string }) {
  const pieces = text.split(/(\s*[·×]\s*)/);
  const parts: string[] = [];
  for (let i = 0; i < pieces.length; i += 2) {
    if (i === 0) parts.push(pieces[i]);
    else parts.push(pieces[i - 1].trim() + " " + pieces[i]);
  }
  if (parts.length === 1) return <>{text}</>;

  // Compound prescriptions can contain long trailing instructions; let those wrap normally.
  const expanded: { text: string; locked: boolean; space: boolean }[] = [];
  parts.forEach((part, i) => {
    const extra = part.match(/^(.+?)(\s*\+\s*.+)$/);
    const head = extra ? extra[1] : part;
    expanded.push({ text: head, locked: true, space: i > 0 });
    if (extra) expanded.push({ text: extra[2].replace(/^\s+/, ""), locked: false, space: true });
  });

  return <>{expanded.map((part, i) => <Fragment key={i}>
    {part.space ? " " : null}
    {part.locked ? <DosePart text={part.text} /> : part.text}
  </Fragment>)}</>;
}

export function DoseText({ text }: { text: string }) {
  const match = text.match(/^(.+?)\s*([（(][^（）()]*[）)])$/);
  if (!match) return <span className="pg-ex-dose"><DoseSegments text={text} /></span>;
  return <span className="pg-ex-dose"><DoseSegments text={match[1]} /><span className="pg-ex-dose-detail">{match[2]}</span></span>;
}
