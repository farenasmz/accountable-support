import { FormEvent, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { fetchSatisfaction, submitRating } from "../api";
import { RatingStars } from "../components/RatingStars";
import type { Rating, SatisfactionTicket } from "../types";

const labels = ["Poor", "Fair", "Good", "Very good", "Excellent"];

/** The page a customer opens from a link to rate the answer to a solved ticket. It has no team navigation. */
export default function SatisfactionPage() {
  const { id = "" } = useParams();
  const [ticket, setTicket] = useState<SatisfactionTicket | null>(null);
  const [error, setError] = useState("");
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<Rating | null>(null);

  useEffect(() => {
    fetchSatisfaction(id).then(setTicket, () =>
      setError("We couldn't find a solved ticket for this link."),
    );
  }, [id]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!ticket) return;
    if (score === 0) {
      setError("Choose a rating from 1 to 5.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      setDone(await submitRating(ticket.id, score, comment));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const rating = done ?? ticket?.rating ?? null;

  return (
    <div className="customer-page">
      <main className="panel customer-card">
        <p className="customer-brand">Accountable Support</p>
        {!ticket && error && <p className="form-error" role="alert">{error}</p>}
        {ticket && rating && (
          <>
            <h1>{done ? "Thank you for your feedback" : "You've already rated this ticket"}</h1>
            <p className="muted">Ticket <span className="mono">{ticket.id}</span>: {ticket.subject}</p>
            <p><RatingStars score={rating.score} /></p>
            {rating.comment && <blockquote>{rating.comment}</blockquote>}
          </>
        )}
        {ticket && !rating && (
          <form onSubmit={onSubmit}>
            <h1>How did we do?</h1>
            <p className="muted">
              Hello {ticket.contact_name}. Ticket <span className="mono">{ticket.id}</span> ({ticket.subject}) is
              solved{ticket.assignee_name ? ` by ${ticket.assignee_name}` : ""}. Please rate the answer you got.
            </p>
            <fieldset className="rating-choice">
              <legend>Your rating</legend>
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className={score === n ? "choice selected" : "choice"}>
                  <input type="radio" name="rating" value={n} checked={score === n} onChange={() => setScore(n)} />
                  <span className="choice-number">{n}</span>
                  <span className="choice-label">{labels[n - 1]}</span>
                </label>
              ))}
            </fieldset>
            <label className="field">
              Comment (optional)
              <textarea rows={4} value={comment} onChange={(e) => setComment(e.target.value)} />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="button primary" disabled={saving}>
              {saving ? "Sending..." : "Send rating"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
