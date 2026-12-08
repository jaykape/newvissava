import { useEffect, useState } from "react";
import type { Bill, Customer } from "../../types";

const PAGE_SIZE = 50; // bills drawn at once; the rest are on later pages

// Which bills the list shows: filtered by customer and date, PAGE_SIZE per page.
// With no filter set it shows every bill. `bills` is newest first (by date, from the API).
export function useBillList(bills: Bill[] | null) {
  // Filters: null / "" means "any".
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [date, setDate] = useState("");
  const [customerBox, setCustomerBox] = useState(0); // bump to empty the customer search box
  const [page, setPage] = useState(0);

  const filtered = (bills ?? []).filter(
    (b) => (customerId === null || b.customer_id === customerId) && (date === "" || b.date === date),
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const shownPage = Math.min(page, pageCount - 1); // a filter or a delete can shrink the list
  const shown = filtered.slice(shownPage * PAGE_SIZE, (shownPage + 1) * PAGE_SIZE);
  const filtering = customerId !== null || date !== "";
  const from = filtered.length === 0 ? 0 : shownPage * PAGE_SIZE + 1;
  const to = shownPage * PAGE_SIZE + shown.length;

  function filterCustomer(c: Customer | null) {
    setCustomerId(c?.id ?? null);
    setPage(0);
  }

  function filterDate(d: string) {
    setDate(d);
    setPage(0);
  }

  function turnTo(p: number) {
    setPage(p);
    document.getElementById("bill-list")?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function clearFilters() {
    setCustomerId(null);
    setDate("");
    setCustomerBox((n) => n + 1);
    setPage(0);
  }

  // A bill to bring into view, e.g. one just saved: the list is sorted by date, so a back-dated
  // bill could land on another page or out of sight. Waits for the reloaded list (not `before`),
  // then clears filters that hide the bill, turns to its page, and scrolls to it.
  const [revealing, setRevealing] = useState<{ id: number; before: Bill[] | null } | null>(null);

  useEffect(() => {
    if (!revealing || !bills || bills === revealing.before) return;
    const index = filtered.findIndex((b) => b.id === revealing.id);
    if (index < 0) {
      if (filtering) clearFilters();
      else setRevealing(null); // not in the list at all
      return;
    }
    const target = Math.floor(index / PAGE_SIZE);
    if (target !== shownPage) {
      setPage(target);
      return;
    }
    document.getElementById(`bill-${revealing.id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    setRevealing(null);
  });

  const reveal = (id: number) => setRevealing({ id, before: bills });

  return {
    filtered, shown, shownPage, pageCount, from, to, filtering, date, customerBox,
    filterCustomer, filterDate, clearFilters, turnTo, reveal,
  };
}
