"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { Badge } from "@/frontend/components/ui/badge";
import { Button } from "@/frontend/components/ui/button";
import { Input } from "@/frontend/components/ui/input";
import { Table, TableCell, TableHead } from "@/frontend/components/ui/table";

export type GridRow = {
  id: string;
  searchText: string;
  status?: string;
  values: ReactNode[];
  sortValues: string[];
  href?: string;
};

export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "Accepted" || status === "On Track" || status === "Active"
      ? "success"
      : status === "Awaiting Review" ||
          status === "Requested" ||
          status === "Expiring" ||
          status === "Review" ||
          status === "Trial" ||
          status === "Invited"
        ? "warning"
        : status === "Rejected" ||
            status === "Expired" ||
            status === "Missing" ||
            status === "Past due" ||
            status === "Action Needed"
          ? "danger"
          : "neutral";
  return <Badge tone={tone}>{status}</Badge>;
}

export function DataGrid({
  title,
  columns,
  rows,
  emptyTitle = "No records yet",
  emptyText = "Add a record to get started.",
  pageSize = 6,
  toolbarAction,
  filters = true,
}: {
  title?: string;
  columns: string[];
  rows: GridRow[];
  emptyTitle?: string;
  emptyText?: string;
  pageSize?: number;
  toolbarAction?: ReactNode;
  filters?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All statuses");
  const [sortIndex, setSortIndex] = useState(0);
  const [sortDescending, setSortDescending] = useState(false);
  const [page, setPage] = useState(1);
  const statuses = Array.from(new Set(rows.map((row) => row.status).filter(Boolean))) as string[];
  const filtered = useMemo(
    () =>
      rows
        .filter(
          (row) =>
            row.searchText.toLocaleLowerCase().includes(query.toLocaleLowerCase()) &&
            (status === "All statuses" || row.status === status),
        )
        .sort(
          (a, b) =>
            (a.sortValues[sortIndex] ?? "").localeCompare(b.sortValues[sortIndex] ?? "") *
            (sortDescending ? -1 : 1),
        ),
    [rows, query, status, sortIndex, sortDescending],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const updateQuery = (value: string) => {
    setQuery(value);
    setPage(1);
  };
  const updateStatus = (value: string) => {
    setStatus(value);
    setPage(1);
  };
  const toggleSort = (index: number) => {
    setSortDescending(sortIndex === index ? !sortDescending : false);
    setSortIndex(index);
  };

  return (
    <section className="data-card">
      {(title || filters || toolbarAction) && (
        <div className="data-card-toolbar">
          {title && <h2>{title}</h2>}
          <div className="data-tools">
            {filters && (
              <>
                <label className="table-search">
                  <Search size={15} />
                  <Input
                    aria-label={`Search ${title ?? "records"}`}
                    placeholder="Search?"
                    value={query}
                    onChange={(event) => updateQuery(event.target.value)}
                  />
                  {query && (
                    <button type="button" aria-label="Clear search" onClick={() => updateQuery("")}>
                      <X size={14} />
                    </button>
                  )}
                </label>
                <select
                  aria-label="Filter by status"
                  value={status}
                  onChange={(event) => updateStatus(event.target.value)}
                >
                  <option>All statuses</option>
                  {statuses.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </>
            )}
            {toolbarAction}
          </div>
        </div>
      )}
      {visibleRows.length ? (
        <>
          <Table>
            <thead>
              <tr>
                {columns.map((column, index) => (
                  <TableHead key={column}>
                    <button
                      type="button"
                      className="sort-heading"
                      onClick={() => toggleSort(index)}
                    >
                      {column}
                      {sortIndex === index &&
                        (sortDescending ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
                    </button>
                  </TableHead>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.id}>
                  {row.values.map((value, index) => (
                    <TableCell key={`${row.id}-${index}`}>
                      {index === 0 && row.href ? (
                        <Link className="table-primary-link" href={row.href}>
                          {value}
                        </Link>
                      ) : (
                        value
                      )}
                    </TableCell>
                  ))}
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="table-pagination">
            <span>
              Showing {filtered.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}?
              {Math.min(currentPage * pageSize, filtered.length)} of {filtered.length}
            </span>
            <div>
              <Button
                size="sm"
                variant="secondary"
                disabled={currentPage <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                <ChevronLeft size={14} /> Previous
              </Button>
              <span className="page-indicator">
                {currentPage} / {pageCount}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={currentPage >= pageCount}
                onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
              >
                Next <ChevronRight size={14} />
              </Button>
            </div>
          </div>
        </>
      ) : (
        <div className="empty-state">
          <span>
            <Search size={18} />
          </span>
          <h3>
            {rows.length && (query || status !== "All statuses")
              ? "No matching records"
              : emptyTitle}
          </h3>
          <p>
            {rows.length && (query || status !== "All statuses")
              ? "Try clearing your search or changing the status filter."
              : emptyText}
          </p>
          {rows.length > 0 && (query || status !== "All statuses") && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                updateQuery("");
                updateStatus("All statuses");
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
