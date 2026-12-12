import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { StartupLogo } from "@/components/apply/StartupLogo";

export interface ActivityRow {
  id: string;
  name: string;
  url: string;
  note: string;
  count: number;
}

export interface ActivityView {
  label: string;
  unit: [one: string, many: string];
  rows: ActivityRow[];
  empty: string;
}

/** One list of member sites, with an optional switch between ways of ranking them. */
export function ActivityCard({ title, hint, views }: { title: string; hint: string; views: ActivityView[] }) {
  const [index, setIndex] = useState(0);
  const view = views[index] ?? views[0];
  const max = Math.max(1, ...view.rows.map((r) => r.count));
  return (
    <section className="dbx-card dbx-activity" aria-label={title}>
      <header>
        <div>
          <h2>{title}</h2>
          <p>{hint}</p>
        </div>
        {views.length > 1 && (
          <div className="dbx-switch" role="group" aria-label="Sort sites">
            {views.map((v, i) => <button key={v.label} type="button" aria-pressed={i === index} onClick={() => setIndex(i)}>{v.label}</button>)}
          </div>
        )}
      </header>
      {view.rows.length === 0 ? <p className="dbx-empty">{view.empty}</p> : (
        <ul key={view.label} tabIndex={0} aria-label={`${title}, ${view.label}`}>
          {view.rows.map((row) => (
            <li key={row.id}>
              <a href={`/api/public/widget/click?id=${row.id}&source=dashboard`} target="_blank" rel="noopener noreferrer">
                <StartupLogo url={row.url} name={row.name} size={38} />
                <span className="dbx-who"><strong>{row.name}</strong><small>{row.note}</small></span>
                <span className="dbx-meter" aria-hidden="true"><i style={{ width: `${(row.count / max) * 100}%` }} /></span>
                <span className="dbx-count"><strong>{row.count.toLocaleString()}</strong><small>{view.unit[row.count === 1 ? 0 : 1]}</small></span>
                <ArrowUpRight aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
