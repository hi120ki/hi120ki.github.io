/**
 * Forward docusaurus-plugin-copy-page-button actions to Google Analytics (GA4).
 */
interface CopyPageActionDetail {
  action?: string;
  url?: string;
}

declare global {
  interface Window {
    __copyPageAnalyticsRegistered?: boolean;
    gtag?: (...args: unknown[]) => void;
  }
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  if (!window.__copyPageAnalyticsRegistered) {
    window.__copyPageAnalyticsRegistered = true;
    document.addEventListener("copy-page-button:action", (event: Event) => {
      const detail = (event as CustomEvent<CopyPageActionDetail>).detail;
      if (!detail?.action) {
        return;
      }
      window.gtag?.("event", "copy_page_action", {
        action: detail.action,
        page_url: detail.url ?? window.location.href,
      });
    });
  }
}

export {};
