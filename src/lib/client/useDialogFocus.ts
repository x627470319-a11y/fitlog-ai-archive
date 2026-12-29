"use client";
import { useEffect, type RefObject } from "react";

const focusable = 'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
/** Move focus into the active sheet, keep keyboard navigation inside, and restore its trigger. */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, open: boolean) {
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const previous = document.activeElement as HTMLElement | null;
    const available = () => Array.from(dialog.querySelectorAll<HTMLElement>(focusable)).filter(el => el.getClientRects().length && !el.closest('[inert]'));
    const focusFirst = () => (available()[0] ?? dialog).focus();
    const siblings: Array<{ el: HTMLElement; inert: boolean }> = [];
    let node: HTMLElement = dialog;
    while (node.parentElement) {
      for (const sibling of Array.from(node.parentElement.children)) {
        if (sibling instanceof HTMLElement && sibling !== node && !['SCRIPT', 'STYLE'].includes(sibling.tagName)) {
          siblings.push({ el: sibling, inert: sibling.inert }); sibling.inert = true;
        }
      }
      node = node.parentElement;
      if (node === document.body) break;
    }
    dialog.tabIndex = -1;
    focusFirst();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const elements = available(); const first = elements[0]; const last = elements[elements.length - 1];
      if (!first) { event.preventDefault(); dialog.focus(); return; }
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      siblings.forEach(({ el, inert }) => { el.inert = inert; });
      if (previous?.isConnected) previous.focus();
    };
  }, [open, ref]);
}
