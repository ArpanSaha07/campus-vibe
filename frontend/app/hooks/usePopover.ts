import { useEffect, useRef, type RefObject } from "react";

/**
 * Closes a small panel on Escape or on a press outside it. Unlike a dialog the
 * page stays usable, so focus is not trapped. Put the ref around the button and
 * the panel together, or the button's own press would close and reopen it.
 */
export function usePopover(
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
    const onPress = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onCloseRef.current();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      onCloseRef.current();
      ref.current?.querySelector<HTMLElement>("[aria-expanded]")?.focus();
    };
    document.addEventListener("mousedown", onPress);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPress);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return ref;
}
