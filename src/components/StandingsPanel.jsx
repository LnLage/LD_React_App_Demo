export default function StandingsPanel({ sortedStandings }) {
  return (
    <section className="panel">
      <h2>Group standings</h2>
      <ul className="standings">
        {sortedStandings.map(([team, points], idx) => (
          <li key={team}>
            <span>
              {idx + 1}. {team}
            </span>
            <strong>{points} pts</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
