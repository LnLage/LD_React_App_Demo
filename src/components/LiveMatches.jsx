import { buildProbabilities } from '../utils/matchData';

function MatchCard({ match, showPredictor, onViewFullStats }) {
  const probs = buildProbabilities(match);
  return (
    <article className="match-card">
      <header>
        <span>{match.live ? 'LIVE' : 'FT'}</span>
        <strong>{match.minute}'</strong>
        <button
          className="stats-btn"
          onClick={() =>
            onViewFullStats({
              id: match.id,
              title: `${match.home} vs ${match.away}`,
              match,
            })
          }
        >
          View Full Stats
        </button>
      </header>
      <h3>
        {match.home} vs {match.away}
      </h3>
      <div className="scoreline">
        <div className="score">{match.homeScore}</div>
        <div>-</div>
        <div className="score">{match.awayScore}</div>
      </div>

      {showPredictor && (
        <div className="probs">
          <p>Win probability</p>
          <div className="prob">
            <strong>{match.home}</strong>
            <span>{probs.home}%</span>
          </div>
          <progress value={probs.home} max="100" />
          <div className="prob">
            <strong>Draw</strong>
            <span>{probs.draw}%</span>
          </div>
          <progress value={probs.draw} max="100" />
          <div className="prob">
            <strong>{match.away}</strong>
            <span>{probs.away}%</span>
          </div>
          <progress value={probs.away} max="100" />
        </div>
      )}
    </article>
  );
}

export default function LiveMatches({ matches, showPredictor, flagName, onViewFullStats }) {
  // showPredictor is the evaluated LaunchDarkly flag: live-match-predictor.
  const debugValue = showPredictor;

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Live matches</h2>
        <span className="pill">{showPredictor ? 'Predictor ON' : 'Predictor OFF'}</span>
      </div>
      <p className="muted">
        <strong>Flag:</strong> {flagName} | <strong>value:</strong> {String(debugValue)}
      </p>
      <p className="muted">
        Live predictor renders probability tiles and updates instantly with feature flag evaluation.
      </p>
      <div className="match-grid">
        {matches.map((match) => (
          <MatchCard key={match.id} match={match} showPredictor={showPredictor} onViewFullStats={onViewFullStats} />
        ))}
      </div>
    </section>
  );
}
