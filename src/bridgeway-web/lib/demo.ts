/** The public demo: the real staff dashboard running on sample data in the visitor's browser. */
export const DEMO_PATH = "/demo";
export function inDemo() {
  return typeof window !== "undefined" && window.location.pathname.replace(/\/+$/, "") === DEMO_PATH;
}
