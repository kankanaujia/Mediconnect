"use client";

import { useCallback, useEffect, useState } from "react";

const PAGE = 50;

/**
 * A bookings list loaded 50 at a time from `endpoint`, filtered by status and a
 * name search (typing waits 300 ms before searching). `loadMore` adds the next page.
 */
export function useBookingList<T>(endpoint: string, status: string, search: string) {
  const [query, setQuery] = useState(search);
  const [items, setItems] = useState<T[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadedKey, setLoadedKey] = useState("");
  const [moreLoading, setMoreLoading] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const url = (offset: number) =>
    `${endpoint}?status=${status}&q=${encodeURIComponent(query)}&offset=${offset}&limit=${PAGE}`;
  const key = `${endpoint}|${status}|${query}|${version}`;

  useEffect(() => {
    let cancelled = false;
    void fetch(url(0))
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (cancelled) return;
        const rows = Array.isArray(data) ? (data as T[]) : [];
        setItems(rows);
        setHasMore(rows.length === PAGE);
        setLoadedKey(key);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- url() is derived from key
  }, [key]);

  const loadMore = async () => {
    setMoreLoading(true);
    const res = await fetch(url(items.length));
    const data = res.ok ? await res.json() : [];
    const rows = Array.isArray(data) ? (data as T[]) : [];
    setItems((prev) => [...prev, ...rows]);
    setHasMore(rows.length === PAGE);
    setMoreLoading(false);
  };

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return { items, hasMore, loading: loadedKey !== key, moreLoading, loadMore, reload };
}
