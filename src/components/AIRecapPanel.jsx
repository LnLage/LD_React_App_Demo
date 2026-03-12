import { aiDefaults } from '../utils/matchData';
import { toAiConfig } from '../utils/ldFlags';

export default function AIRecapPanel({ aiConfig, flagName, favoriteTeam, isLoading, error, recapText, onGenerateRecap }) {
  // aiConfig is injected from App via flags.recapAiConfig (LaunchDarkly AI Config flag).
  const config = toAiConfig(aiConfig || aiDefaults);
  const configLines = {
    enabled: config.enabled,
    model: config.model,
    tone: config.systemPrompt?.slice(0, 120),
    systemPromptLength: config.systemPrompt?.length || 0,
  };
  return (
    <section className="panel">
      <h2>AI recap (LaunchDarkly AI Config-controlled)</h2>
      <p className="muted">
        <strong>Flag:</strong> {flagName}
      </p>
      <p className="muted">
        Driven by JSON config: prompt tone + model can be updated from LaunchDarkly without redeploying.
      </p>
      <p className="muted">
        Current fan focus: <strong>{favoriteTeam || 'not set'}</strong>
      </p>
      <p className="muted">
        Active model: <strong>{config.model}</strong> | enabled: <strong>{String(config.enabled)}</strong> | tone hint:{' '}
        <strong>{configLines.tone}</strong>
      </p>
      <button className="primary" onClick={() => onGenerateRecap()} disabled={isLoading !== null}>
        Generate recap for first match
      </button>
      {isLoading && <p className="muted">Generating with model {config.model}…</p>}
      {error && <p className="error">{error}</p>}
      {recapText && <p className="recap">{recapText}</p>}
    </section>
  );
}
