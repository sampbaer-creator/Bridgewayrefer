export default function LocalPreviewBanner({ area }: { area: "staff" | "admin" }) {
  return <aside className="local-preview-banner" role="status">
    <p><strong>Local preview.</strong> Sample data only. Board moves and contact logs stay in memory and never reach the API.</p>
    <a href={`/${area}`}>Exit preview</a>
  </aside>;
}
