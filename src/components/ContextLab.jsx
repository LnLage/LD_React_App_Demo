export default function ContextLab({ contextDraft, onContextChange, onApplyContext }) {
  // This panel edits context attributes that are sent to LaunchDarkly on Apply Context.
  return (
    <section className="panel">
      <h2>Context targeting lab</h2>
      <p>Change these fields, click Apply, and watch feature visibility and rollout respond without redeploy.</p>
      <div className="grid">
        <label>
          Name
          <input value={contextDraft.name} onChange={(e) => onContextChange({ name: e.target.value })} />
        </label>
        <label>
          Country
          <select value={contextDraft.country} onChange={(e) => onContextChange({ country: e.target.value })}>
            <option>US</option>
            <option>MX</option>
            <option>BR</option>
            <option>AR</option>
            <option>ES</option>
            <option>DE</option>
            <option>GB</option>
          </select>
        </label>
        <label>
          Subscription Tier
          <select value={contextDraft.subscription_tier} onChange={(e) => onContextChange({ subscription_tier: e.target.value })}>
            <option>free</option>
            <option>premium</option>
          </select>
        </label>
        <label>
          Favorite Team
          <input value={contextDraft.favorite_team} onChange={(e) => onContextChange({ favorite_team: e.target.value })} />
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={contextDraft.beta_tester}
            onChange={(e) => onContextChange({ beta_tester: e.target.checked })}
          />
          Beta tester
        </label>
      </div>
      <button className="primary" onClick={onApplyContext}>
        Apply Context
      </button>
    </section>
  );
}
