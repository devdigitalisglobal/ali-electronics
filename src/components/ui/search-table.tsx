"use client";
import { useRef, useState } from "react";
import { Search } from "lucide-react";

export function SearchTable({ head, title, children }: { head: string[]; title?: string; children: React.ReactNode }) {
  const body = useRef<HTMLTableSectionElement>(null);
  const [none, setNone] = useState(false);
  function filter(q: string) {
    const term = q.trim().toLowerCase();
    let shown = 0;
    for (const row of Array.from(body.current?.rows ?? [])) {
      row.hidden = !row.innerText.toLowerCase().includes(term) && !!term;
      if (!row.hidden) shown++;
    }
    setNone(shown === 0);
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <h2 className="font-semibold">{title ?? "Records"}</h2>
        <label className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-3 size-4 text-muted" />
          <input aria-label="Search this list" placeholder="Search this list" onChange={(e) => filter(e.target.value)} className="h-10 w-full rounded-full border border-line bg-bg pl-9 pr-4 text-sm outline-none focus:border-gold" />
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="tbl"><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody ref={body}>{children}</tbody></table>
        {none && <p className="p-8 text-center text-sm text-muted">No matches.</p>}
      </div>
    </>
  );
}
