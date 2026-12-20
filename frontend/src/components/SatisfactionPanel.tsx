import { Link } from "react-router-dom";
import { formatDateTime } from "../format";
import type { Ticket } from "../types";
import { RatingStars } from "./RatingStars";

/** The customer's rating on a ticket, or the link to the satisfaction page once the ticket is solved. */
export default function SatisfactionPanel({ ticket }: { ticket: Ticket }) {
  if (ticket.status !== "Solved" && !ticket.rating) return null;
  const link = `/satisfaction/${ticket.id}`;
  return (
    <section className="panel satisfaction-panel" aria-labelledby="satisfaction-heading">
      <h2 id="satisfaction-heading">Customer satisfaction</h2>
      {ticket.rating ? (
        <>
          <p>
            <RatingStars score={ticket.rating.score} />{" "}
            <span className="muted">Rated {formatDateTime(ticket.rating.created_at)}</span>
          </p>
          {ticket.rating.comment ? (
            <blockquote>{ticket.rating.comment}</blockquote>
          ) : (
            <p className="muted">No comment left.</p>
          )}
        </>
      ) : (
        <p className="muted">The customer hasn't rated this answer yet.</p>
      )}
      <p>
        Satisfaction page for the customer:{" "}
        <Link to={link} className="mono">{`${window.location.origin}${link}`}</Link>
      </p>
    </section>
  );
}
