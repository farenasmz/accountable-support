import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchArticles, fetchTicketArticles, linkArticle, unlinkArticle } from "../api";
import type { ArticleSummary } from "../types";

/** The knowledge base articles linked to a ticket, with a search to link more. */
export default function TicketArticles({ ticketId }: { ticketId: number }) {
  const [linked, setLinked] = useState<ArticleSummary[]>([]);
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<ArticleSummary[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchTicketArticles(ticketId).then((r) => setLinked(r.articles), (e: Error) => setError(e.message));
  }, [ticketId]);

  useEffect(() => {
    if (!searching) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchArticles(q.trim(), "", controller.signal).then(
        (r) => setResults(r.articles),
        (e: Error) => e.name !== "AbortError" && setError(e.message),
      );
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, searching]);

  async function change(action: Promise<{ articles: ArticleSummary[] }>) {
    try {
      setLinked((await action).articles);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  const linkedIds = new Set(linked.map((a) => a.id));

  return (
    <section className="panel" aria-labelledby="ticket-articles">
      <div className="section-head">
        <h2 id="ticket-articles">Knowledge base articles</h2>
        <button type="button" className="button secondary" onClick={() => setSearching((open) => !open)}>
          {searching ? "Done" : "Link an article"}
        </button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {linked.length === 0 && <p className="muted">No articles linked to this ticket.</p>}
      <ul className="link-list">
        {linked.map((a) => (
          <li key={a.id}>
            <span className="category-tag">{a.category}</span>
            <Link to={`/knowledge/${a.id}`}>{a.title}</Link>
            <button type="button" className="button link" aria-label={`Unlink ${a.title}`} onClick={() => change(unlinkArticle(ticketId, a.id))}>
              Unlink
            </button>
          </li>
        ))}
      </ul>
      {searching && (
        <div className="article-picker">
          <label>
            <span className="visually-hidden">Search articles to link</span>
            <input type="search" placeholder="Search articles to link" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          </label>
          {results.length === 0 ? (
            <p className="muted">No articles match.</p>
          ) : (
            <ul className="link-list">
              {results.slice(0, 8).map((a) => (
                <li key={a.id}>
                  <span className="category-tag">{a.category}</span>
                  <span>{a.title}</span>
                  {linkedIds.has(a.id) ? (
                    <span className="muted">Linked</span>
                  ) : (
                    <button type="button" className="button link" aria-label={`Link ${a.title}`} onClick={() => change(linkArticle(ticketId, a.id))}>
                      Link
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
