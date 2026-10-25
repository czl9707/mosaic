import { useCallback, useEffect, useState } from "react";

// The `dark` class on <html> flips the token set (Flexoki dark).
// `?dark=1` in the URL wins over localStorage.
export function useDarkMode() {
  const [dark, setDark] = useState(
    () =>
      new URLSearchParams(window.location.search).get("dark") === "1"
      || localStorage.getItem("viewer-dark") === "1",
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("viewer-dark", dark ? "1" : "0");
  }, [dark]);

  const toggle = useCallback(() => setDark((d) => !d), []);
  return { dark, toggle };
}
