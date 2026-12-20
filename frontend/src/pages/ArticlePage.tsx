import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { createArticle, fetchArticle, updateArticle } from "../api";
import { PriorityBadge, StatusBadge } from "../components/Badges";
import { formatAge, formatDateTime } from "../format";
import type { Article } from "../types";

/** Reads one article, edits it, or (with no id in the address) writes a new one. */
export default function ArticlePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [article, setArticle] = useState<Article | null>(null);
  const [editing, setEditing] = useState(!id);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(false);
    setEditing(!id);
    setError("");
    if (!id) return setArticle(null);
    setArticle(null);
    fetchArticle(id).then(setArticle, (e: Error) => setError(e.message));
  }, [id]);

  async function save(values: { title: string; category: string; body: string }) {
    const result = article ? await updateArticle(article.id, values) : await createArticle(values);
    if (article) {
      setArticle(result);
      setEditing(false);
      setSaved(true);
    } else {
      navigate(`/knowledge/${result.id}`);
    }
  }

  return (
    <>
      <p><Link to="/knowledge">Back to the knowledge base</Link></p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {editing && (id ? article : true) && (
        <ArticleForm article={article} onSave={save} onCancel={() => (article ? setEditing(false) : navigate("/knowledge"))} />
      )}
      {!editing && article && (
        <>
          <header className="page-header">
            <div>
              <span className="category-tag">{article.category}</span>
              <h1>{article.title}</h1>
              <p className="muted">Updated {formatDateTime(article.updated_at)}</p>
            </div>
            <button type="button" className="button secondary" onClick={() => { setEditing(true); setSaved(false); }}>
              Edit article
            </button>
          </header>
          {saved && <p className="notice" role="status">Article saved.</p>}
          <section className="panel article-body">{article.body}</section>
          <section className="panel" aria-labelledby="linked-tickets">
            <h2 id="linked-tickets">Tickets linked to this article</h2>
            {article.tickets.length === 0 ? (
              <p className="muted">No tickets use this article yet. Link it from a ticket.</p>
            ) : (
              <ul className="link-list">
                {article.tickets.map((t) => (
                  <li key={t.id}>
                    <span className="mono">{t.id}</span>
                    <Link to={`/tickets/${t.id}`}>{t.subject}</Link>
                    <span className="muted">{t.organization.name}, {formatAge(t.created_at)}</span>
                    <StatusBadge status={t.status} />
                    <PriorityBadge priority={t.priority} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
}

interface FormProps {
  article: Article | null;
  onSave: (values: { title: string; category: string; body: string }) => Promise<void>;
  onCancel: () => void;
}

function ArticleForm({ article, onSave, onCancel }: FormProps) {
  const [title, setTitle] = useState(article?.title ?? "");
  const [category, setCategory] = useState(article?.category ?? "");
  const [body, setBody] = useState(article?.body ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return setError("Add a title.");
    if (!category.trim()) return setError("Add a category.");
    if (!body.trim()) return setError("Write the article.");
    setError("");
    setSaving(true);
    try {
      await onSave({ title, category, body });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setSaving(false);
    }
  }

  return (
    <form className="panel article-form" onSubmit={submit} noValidate>
      <h1>{article ? "Edit article" : "New article"}</h1>
      <label>
        Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
      </label>
      <label>
        Category
        <input value={category} onChange={(e) => setCategory(e.target.value)} maxLength={60} />
      </label>
      <label>
        Article
        <textarea rows={14} value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" className="button secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="button primary" disabled={saving}>
          {saving ? "Saving..." : "Save article"}
        </button>
      </div>
    </form>
  );
}
