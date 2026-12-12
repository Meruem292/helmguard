import React from "react";

export interface ResponsiveColumn<T> {
  key: string;
  header: string;
  isRowHeader?: boolean;
  render: (row: T) => React.ReactNode;
}

export interface ResponsiveTableProps<T> {
  caption: string;
  columns: ResponsiveColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  emptyMessage?: string;
}

export function ResponsiveTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  emptyMessage = "No records found for this project site.",
}: ResponsiveTableProps<T>) {
  if (rows.length === 0) {
    return (
      <div
        className="hg-card"
        style={{
          textAlign: "center",
          padding: "var(--hg-space-xl)",
          color: "var(--hg-text-muted)",
          fontSize: "var(--hg-text-sm)",
        }}
      >
        {emptyMessage}
      </div>
    );
  }

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={caption}
      className="hg-table-wrapper"
    >
      <table className="hg-table">
        <caption
          style={{
            position: "absolute",
            width: "1px",
            height: "1px",
            overflow: "hidden",
            clipPath: "inset(50%)",
            whiteSpace: "nowrap",
          }}
        >
          {caption}
        </caption>
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} scope="col">
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((col, index) => {
                const useTh = col.isRowHeader ?? index === 0;
                if (useTh) {
                  return (
                    <th key={col.key} scope="row">
                      {col.render(row)}
                    </th>
                  );
                }
                return (
                  <td key={col.key} data-label={col.header}>
                    <span>{col.render(row)}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
