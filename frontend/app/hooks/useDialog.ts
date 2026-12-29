import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * What every modal surface owes a keyboard: focus moves in, Tab stays in,
 * Escape closes, the page behind does not scroll, and focus goes back to where
 * it was. Shared by the sign up prompt, the bottom sheets and the chat drawer.
 */
export function useDialog(
  open: boolean,
  onClose: () => void,
): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement | null>(null);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const active = document.activeElement as HTMLElement | null;
    // autoFocus inside the dialog has already run, so it is not the opener.
    const opener = active && !ref.current?.contains(active) ? active : null;
    const { body } = document;
    const overflow = body.style.overflow;
    body.style.overflow = "hidden";

    if (!ref.current?.contains(document.activeElement)) {
      ref.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    }

    // On the document, not the dialog: clicking a heading inside hands focus to
    // <body>, and a keydown there never reaches the dialog's own handler.
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onCloseRef.current();
      if (e.key !== "Tab") return;
      const items = Array.from(ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, [open]);

  return ref;
}
