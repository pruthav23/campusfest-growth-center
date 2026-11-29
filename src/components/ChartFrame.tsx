// Every chart: an aria-label summary plus a visually hidden data table.
import type { ReactNode } from 'react';
export default function ChartFrame({ summary, columns, rows, children, className }:
  { summary: string; columns: string[]; rows: (string | number)[][]; children: ReactNode; className?: string }) {
  return (
    <figure className={className}>
      <div role="img" aria-label={summary}>{children}</div>
      <figcaption className="sr-only">{summary}</figcaption>
      <div className="sr-only"><table>
        <caption>{summary}</caption>
        <thead><tr>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((v, j) => j === 0 ? <th key={j} scope="row">{v}</th> : <td key={j}>{v}</td>)}</tr>)}</tbody>
      </table></div>
    </figure>
  );
}
