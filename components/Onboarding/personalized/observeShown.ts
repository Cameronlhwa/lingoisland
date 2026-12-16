/** Report a rendered, on-screen surface once. Callers own assignment and deduplication. */
export function observeShown(element: Element | null, report: () => void) {
  if (!element || typeof IntersectionObserver === "undefined") return;
  let visible = false;
  let stopped = false;
  const stop = () => {
    stopped = true;
    observer.disconnect();
    document.removeEventListener("visibilitychange", check);
  };
  function check() {
    if (
      stopped ||
      !visible ||
      document.visibilityState !== "visible" ||
      !element?.isConnected
    )
      return;
    stop();
    report();
  }
  const observer = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio > 0;
      check();
    },
    { threshold: [0, 0.01] },
  );
  observer.observe(element);
  document.addEventListener("visibilitychange", check);
  return stop;
}
