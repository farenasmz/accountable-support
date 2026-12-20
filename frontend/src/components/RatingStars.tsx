export function RatingStars({ score }: { score: number }) {
  return (
    <span className="stars" role="img" aria-label={`${score} out of 5`} title={`${score} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= score ? "star on" : "star"} aria-hidden="true">★</span>
      ))}
    </span>
  );
}
