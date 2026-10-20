"use client";

import { useEffect, useRef } from "react";

// Sólo el diálogo superior captura el teclado. El scroll se restaura cuando
// se cierra el último, incluso si los diálogos se desmontan en distinto orden.
const panels: HTMLDivElement[] = [];
let bodyStyle: { overflow: string; paddingRight: string } | null = null;

export function useModal(onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const opener = document.activeElement as HTMLElement | null;
    if (panels.length === 0) {
      bodyStyle = { overflow: document.body.style.overflow, paddingRight: document.body.style.paddingRight };
      const gutter = window.innerWidth - document.documentElement.clientWidth;
      document.body.style.overflow = "hidden";
      if (gutter > 0) document.body.style.paddingRight = `${gutter}px`;
    }
    panels.push(panel);
    const isTop = () => panels[panels.length - 1] === panel;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isTop()) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const controls = Array.from(panel.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, [tabindex]',
      )).filter((el) => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert], [hidden], [aria-hidden="true"]') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
      if (!controls.length) {
        event.preventDefault(); panel.focus(); return;
      }
      const active = document.activeElement;
      const index = controls.indexOf(active as HTMLElement);
      if (index === -1 || (event.shiftKey && index === 0) || (!event.shiftKey && index === controls.length - 1)) {
        event.preventDefault();
        (event.shiftKey ? controls[controls.length - 1] : controls[0]).focus();
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      if (isTop() && !panel.contains(event.target as Node)) panel.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", onFocusIn);
    panel.focus();
    return () => {
      const wasTop = isTop();
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
      panels.splice(panels.indexOf(panel), 1);
      if (!panels.length && bodyStyle) {
        document.body.style.overflow = bodyStyle.overflow;
        document.body.style.paddingRight = bodyStyle.paddingRight;
        bodyStyle = null;
      }
      if (wasTop) {
        const next = panels[panels.length - 1];
        if (opener?.isConnected && (!next || next.contains(opener))) opener.focus();
        else next?.focus();
      }
    };
  }, []);
  return panelRef;
}
