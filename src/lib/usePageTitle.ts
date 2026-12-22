import { useEffect } from "react";

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} — RUZDEV` : "RUZDEV — учись программировать на практике";
  }, [title]);
}
