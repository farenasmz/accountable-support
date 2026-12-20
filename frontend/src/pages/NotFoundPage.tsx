import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <>
      <h1>Page not found</h1>
      <p><Link to="/tickets">Go to the ticket list</Link></p>
    </>
  );
}
