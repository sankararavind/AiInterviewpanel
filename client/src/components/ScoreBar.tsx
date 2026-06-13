export function ScoreBar({ score }: { score: number }) {
  const pct = Math.max(0, Math.min(100, score * 10));
  const tone = score >= 8 ? "good" : score >= 5 ? "ok" : "poor";
  return (
    <div className="score-bar">
      <div className={`score-fill ${tone}`} style={{ width: `${pct}%` }} />
      <span className="score-label">{score}/10</span>
    </div>
  );
}
