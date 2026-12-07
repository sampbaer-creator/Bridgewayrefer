export default function LocalPreviewBanner({ area }: { area: "staff" | "admin" }) {
  return <aside className="local-preview-banner" role="status">
    <p><strong>Local preview.</strong> Sample data only; API writes are blocked.</p>
    <a href={`/${area}`}>Exit preview</a>
  </aside>;
}
