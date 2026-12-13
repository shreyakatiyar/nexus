/** Table view of a chart's data: the accessible, copy-friendly equivalent of the plot. */
export function ChartTable({ columns, rows, caption }) {
  return (
    <div className="max-h-72 overflow-auto rounded-lg border border-border">
      <table className="w-full min-w-max text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-surface-muted text-xs text-muted">
          <tr>
            {columns.map((c, i) => (
              <th key={c.key} scope="col" className={`px-3 py-2 font-medium ${i > 0 ? 'text-right' : ''}`}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row, r) => (
            <tr key={r}>
              {columns.map((c, i) => (
                <td key={c.key} className={`px-3 py-1.5 whitespace-nowrap ${i > 0 ? 'text-right tabular-nums' : ''}`}>
                  {c.format ? c.format(row[c.key]) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
