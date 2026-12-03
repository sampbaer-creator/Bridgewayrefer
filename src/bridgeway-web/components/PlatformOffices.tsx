import { useEffect, useState } from "react";
import { api } from "../lib/api";

type Office = { id: string; businessId: string; name: string; active: boolean };
type Directory = { offices: Office[]; nextCursor?: string | null };

export default function PlatformOffices({ businesses, onOpen }: {
  businesses: { businessId: string; name: string }[];
  onOpen: (businessId: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [state, setState] = useState("");
  const [pages, setPages] = useState<string[]>([""]);
  const [directory, setDirectory] = useState<Directory | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const businessesById = new Map(businesses.map(business => [business.businessId, business.name]));

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (state) params.set("state", state);
    const cursor = pages.at(-1);
    if (cursor) params.set("cursor", cursor);
    const timer = window.setTimeout(() => {
      api<Directory>("/api/admin/offices?" + params, { signal: controller.signal })
        .then(result => { if (!controller.signal.aborted) setDirectory(result); })
        .catch(() => { if (!controller.signal.aborted) setError("The office directory is unavailable."); });
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [search, state, pages, retry]);

  function changePage(next: string[]) {
    setDirectory(null);
    setError("");
    setPages(next);
  }

  return <section className="card platform-ops-directory" aria-labelledby="office-directory-title">
    <h2 id="office-directory-title">Platform office directory</h2>
    <div className="platform-ops-toolbar">
      <label>Search offices<input maxLength={120} type="search" value={search} onChange={event => { setSearch(event.target.value); changePage([""]); }} /></label>
      <label>Intake status<select value={state} onChange={event => { setState(event.target.value); changePage([""]); }}>
        <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Paused</option>
      </select></label>
    </div>
    {error ? <p role="alert">{error} <button className="secondary" onClick={() => { changePage([""]); setRetry(value => value + 1); }}>Retry</button></p> :
      !directory ? <p role="status">Loading offices?</p> : <>
        <div className="table-scroll"><table className="office-table">
          <thead><tr><th scope="col">Office</th><th scope="col">Workspace</th><th scope="col">Intake</th><th scope="col">Action</th></tr></thead>
          <tbody>{directory.offices.map(office => <tr key={office.businessId + "/" + office.id}>
            <th scope="row">{office.name}</th><td>{businessesById.get(office.businessId) ?? "Unavailable"}</td>
            <td>{office.active ? "Active" : "Paused"}</td>
            <td><button className="secondary" disabled={!businessesById.has(office.businessId)} onClick={() => onOpen(office.businessId)}>Manage office</button></td>
          </tr>)}</tbody>
        </table></div>
        {!directory.offices.length && <p role="status">{directory.nextCursor ? "Continue to check the next page." : "No offices found."}</p>}
        <div className="platform-directory-pager">
          <button className="secondary" aria-label="Previous office page" disabled={pages.length < 2} onClick={() => changePage(pages.slice(0, -1))}>?</button>
          <span>Page {pages.length}</span>
          <button className="secondary" aria-label="Next office page" disabled={!directory.nextCursor} onClick={() => { if (directory.nextCursor) changePage([...pages, directory.nextCursor]); }}>?</button>
        </div>
      </>}
  </section>;
}
