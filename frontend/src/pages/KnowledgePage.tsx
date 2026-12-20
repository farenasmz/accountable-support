import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchArticles } from "../api";
import { formatAge } from "../format";
import type { ArticleSummary } from "../types";

export default function KnowledgePage() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const [search, setSearch] = useState(q);
  const [articles, setArticles] = useState<ArticleSummary[] | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [error, setError] = useState("");

  function update(changes: Record<string, string>) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  }

  // The box updates the address after a short pause in typing.
  useEffect(() => {
    if (search.trim() === q) return;
    const timer = setTimeout(() => update({ q: search.trim() }), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, q]);

  useEffect(() => {
    const controller = new AbortController();
    fetchArticles(q, category, controller.signal).then(
      (result) => {
        setArticles(result.articles);
        setCategories(result.categories);
        setError("");
      },
      (e: Error) => {
        if (e.name !== "AbortError") setError(e.message);
      },
    );
    return () => controller.abort();
  }, [q, category]);

  const filtered = Boolean(q || category);

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Knowledge base</h1>
          <p className="muted">
            {articles ? `${articles.length} ${articles.length === 1 ? "article" : "articles"}${filtered ? " match your search" : ""}` : "Loading..."}
          </p>
        </div>
        <Link to="/knowledge/new" className="button primary">New article</Link>
      </header>
      <section className="panel filters" aria-label="Search and filter">
        <label className="search">
          <span className="visually-hidden">Search articles</span>
          <input
            type="search"
            placeholder="Search titles and text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          <span className="visually-hidden">Category</span>
          <select aria-label="Category" value={category} onChange={(e) => update({ category: e.target.value })}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        {filtered && (
          <button
            type="button"
            className="button link"
            onClick={() => {
              setSearch("");
              update({ q: "", category: "" });
            }}
          >
            Clear filters
          </button>
        )}
      </section>
      {error && <p className="form-error" role="alert">{error}</p>}
      {articles && articles.length === 0 && (
        <section className="panel"><p className="empty">No articles match your search.</p></section>
      )}
      {articles && articles.length > 0 && (
        <ul className="article-list">
          {articles.map((a) => (
            <li key={a.id} className="panel article-card">
              <span className="category-tag">{a.category}</span>
              <h2><Link to={`/knowledge/${a.id}`}>{a.title}</Link></h2>
              <p>{a.snippet}</p>
              <p className="muted small">
                Updated {formatAge(a.updated_at)}
                {a.ticket_count ? ` · linked to ${a.ticket_count} ${a.ticket_count === 1 ? "ticket" : "tickets"}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
