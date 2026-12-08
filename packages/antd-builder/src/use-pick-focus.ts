/**
 * The keyboard's place after a widget is picked (doc/ADR/0026-customization-ux.md "Adding a widget"): the catalog
 * closes at the pick and the picked card goes with it, so the focus would fall to the top of the page. It goes to
 * the chosen widget's card instead — step 2, where the person's next move is.
 */
import { useCallback, useEffect, useRef, useState } from "react";

export function usePickFocus(select: (type: string) => void) {
  const chosenRef = useRef<HTMLDivElement>(null);
  /** Counted, not a flag: the same widget picked again moves the focus again. */
  const [picks, setPicks] = useState(0);
  const pick = useCallback(
    (type: string) => {
      select(type);
      setPicks((count) => count + 1);
    },
    [select],
  );
  useEffect(() => {
    if (picks > 0) chosenRef.current?.focus();
  }, [picks]);
  return { chosenRef, pick };
}
