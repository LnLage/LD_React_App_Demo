export default function StatsExperiment({ matches, statsLayout, flagName, statsClicks }) {
  // statsLayout is the evaluated LaunchDarkly variant for stats-layout-variant (table | cards).
  const activeLayout = statsLayout;

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Match stats layout experiment</h2>
        <span className="pill">Current variant: {activeLayout}</span>
      </div>
      <p className="muted">
        <strong>Flag:</strong> {flagName} | <strong>value:</strong> {String(activeLayout)}
      </p>
      <p className="muted">
        The experiment is served by variant targeting, and each “View Full Stats” action is tracked for conversion analysis.
      </p>
      {activeLayout === 'cards' ? (
        <div className="stats-cards">
          {matches.map((match) => (
            <article key={`s-${match.id}`} className="mini-card">
              <h4>
                {match.home} vs {match.away}
              </h4>
              <ul>
                <li>
                  Possession {match.possessionHome}% / {match.possessionAway}%
                </li>
                <li>
                  Shots {match.shotsHome} / {match.shotsAway}
                </li>
                <li>
                  Fouls {match.foulsHome} / {match.foulsAway}
                </li>
                <li>
                  Cards {match.cardsHome} / {match.cardsAway}
                </li>
              </ul>
            </article>
          ))}
        </div>
      ) : (
        <table className="stats-table">
          <thead>
            <tr>
              <th>Match</th>
              <th>Possession</th>
              <th>Shots</th>
              <th>Fouls</th>
              <th>Cards</th>
            </tr>
          </thead>
          <tbody>
            {matches.map((match) => (
              <tr key={`t-${match.id}`}>
                <td>
                  {match.home} / {match.away}
                </td>
                <td>
                  {match.possessionHome}% / {match.possessionAway}%
                </td>
                <td>
                  {match.shotsHome} / {match.shotsAway}
                </td>
                <td>
                  {match.foulsHome} / {match.foulsAway}
                </td>
                <td>
                  {match.cardsHome} / {match.cardsAway}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="muted">
        Total clicks: {statsClicks.table + statsClicks.cards} (table: {statsClicks.table}, cards: {statsClicks.cards})
      </p>
    </section>
  );
}
