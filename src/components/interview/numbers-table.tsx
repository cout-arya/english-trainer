import type { Row } from "@/lib/interview/rounds";

/** Numbers of several answers side by side. */
export const NumbersTable = ({ columns, rows }: { columns: string[]; rows: Row[] }) => (
  <div className="overflow-x-auto">
    <table className="w-full max-w-3xl text-left">
      <thead>
        <tr className="border-b-2 border-ink">
          <th className="py-3 pr-5"><span className="sr-only">Measure</span></th>
          {columns.map((name) => <th key={name} className="py-3 pr-5">{name}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.name} className="border-b border-line align-top">
            <th scope="row" className="py-3 pr-5 font-normal">{row.name}</th>
            {row.values.map((value, i) => <td key={i} className="py-3 pr-5 font-bold">{value}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
