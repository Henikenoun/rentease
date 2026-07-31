"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { describeRange, pageNumbers, type TablePage } from "@/lib/data-table";

interface TablePaginationProps {
  readonly page: TablePage<unknown>;
  readonly onPageChange: (page: number) => void;
  /** Nom au singulier utilisé dans le compteur : « 1–5 sur 15 contrats ». */
  readonly noun: string;
}

export function TablePagination({ page, onPageChange, noun }: TablePaginationProps) {
  const isFirst = page.page <= 1;
  const isLast = page.page >= page.pageCount;

  return (
    <nav className="table-pagination" aria-label="Pagination">
      <p className="table-pagination__count" aria-live="polite">
        {describeRange(page, noun)}
        {page.total > 0 && ` ${noun}${page.total > 1 ? "s" : ""}`}
      </p>

      <div className="table-pagination__controls">
        <button
          className="table-pagination__step"
          type="button"
          disabled={isFirst}
          onClick={() => onPageChange(page.page - 1)}
          aria-label="Page précédente"
        >
          <ChevronLeft size={15} aria-hidden="true" />
        </button>

        {pageNumbers(page.page, page.pageCount).map((number) => (
          <button
            className={cn(
              "table-pagination__page",
              number === page.page && "is-current",
            )}
            key={number}
            type="button"
            aria-label={`Page ${number}`}
            aria-current={number === page.page ? "page" : undefined}
            onClick={() => onPageChange(number)}
          >
            {number}
          </button>
        ))}

        <button
          className="table-pagination__step"
          type="button"
          disabled={isLast}
          onClick={() => onPageChange(page.page + 1)}
          aria-label="Page suivante"
        >
          <ChevronRight size={15} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
