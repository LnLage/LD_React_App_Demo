import { useEffect, useMemo, useState, useRef } from 'react';
// LaunchDarkly React SDK hooks:
// - useLDClient: access LD client methods identify() and track()
// - useFlags: access evaluated feature flags for current context
import { useFlags, useLDClient } from 'launchdarkly-react-client-sdk';
import { aiDefaults, initialMatches, simulateLiveUpdate } from './utils/matchData';
import { normalizeFlags } from './utils/ldFlags';
import AIRecapPanel from './components/AIRecapPanel';
import ContextLab from './components/ContextLab';
import LiveMatches from './components/LiveMatches';
import StandingsPanel from './components/StandingsPanel';
import StatsExperiment from './components/StatsExperiment';

function buildStandings(matches) {
  return Object.entries(
    matches
      .map((match) => ({
        team: match.home,
        points: match.homeScore >= match.awayScore ? (match.homeScore > match.awayScore ? 3 : 1) : 0,
      }))
      .concat(
        matches.map((match) => ({
          team: match.away,
          points: match.awayScore >= match.homeScore ? (match.awayScore > match.homeScore ? 3 : 1) : 0,
        })),
      )
      .reduce((acc, row) => {
        acc[row.team] = (acc[row.team] || 0) + row.points;
        return acc;
      }, {}),
  ).sort((a, b) => b[1] - a[1]);
}

function clampValue(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function deriveRecapTone(promptText = '') {
  const normalized = promptText.toLowerCase();
  if (normalized.includes('analyst') || normalized.includes('tactical') || normalized.includes('precision')) {
    return 'analyst';
  }
  if (normalized.includes('technical') || normalized.includes('data') || normalized.includes('statistics')) {
    return 'stats';
  }
  return 'casual';
}

function pickRecapTemplate(tone) {
  if (tone === 'analyst') {
    return {
      opener: [
        'A tactical review of the sequence shows',
        'From a structured game-flow perspective',
        'An analytical pass on the second half reveals',
      ],
      close: [
        'expectability was driven by conversion efficiency and defensive transitions.',
        'the outcome tracks tightly to xG-like momentum shifts and territorial control.',
        'expectability came from shot quality and recovery discipline under pressure.',
      ],
    };
  }
  if (tone === 'stats') {
    return {
      opener: [
        'Looking at the numbers first',
        'The stat split points to',
        'Measured by production and control metrics,',
      ],
      close: [
        'possession intensity and shot volume were the strongest separators.',
        'the numbers show a clear control trend despite the final scoreline.',
        'discipline and transition count helped decide the closing window.',
      ],
    };
  }
  return {
    opener: [
      'What a match moment for fans!',
      'This one had all the excitement',
      'This game had major energy',
    ],
    close: [
      'it was chaos, crowd energy, and heart in equal parts.',
      'the atmosphere stayed electric right to the end.',
      'the story kept everyone on the edge.',
    ],
  };
}

function buildRecapText(config, match, activeContext) {
  const prompt = String(config.systemPrompt || aiDefaults.systemPrompt);
  const tone = deriveRecapTone(prompt);
  const model = String(config.model || 'gpt-4o-mini');
  const favoriteTeam = activeContext.favorite_team || 'your team';

  const isFavoriteHome = match.home === favoriteTeam;
  const isFavoriteAway = match.away === favoriteTeam;
  const fanFocus = isFavoriteHome || isFavoriteAway ? `for ${favoriteTeam} supporters` : `for ${favoriteTeam} fans watching neutrally`;

  const scoreDifferential = match.homeScore - match.awayScore;
  const isHomeWin = scoreDifferential > 0;
  const isAwayWin = scoreDifferential < 0;
  const resultVerb =
    scoreDifferential === 0 ? 'drew level' : isHomeWin ? `${match.home} edged` : `${match.away} held off`;
  const winner = isHomeWin ? match.home : isAwayWin ? match.away : 'Both teams';

  const possessionGap = Math.abs(match.possessionHome - match.possessionAway);
  const possessionLead =
    possessionGap >= 10 ? `${possessionGap}% possession edge` : `${possessionGap}% possession gap`;
  const shotDiff = Math.abs(match.shotsHome - match.shotsAway);
  const shotLeader = match.shotsHome > match.shotsAway ? match.home : match.away;
  const cardDiff = Math.abs(match.cardsHome - match.cardsAway);

  const templates = pickRecapTemplate(tone);
  const openLine = templates.opener[Math.abs(scoreDifferential + match.minute) % templates.opener.length];
  const closeLine = templates.close[Math.abs((match.minute || 0) + shotDiff + cardDiff) % templates.close.length];

  const momentum = scoreDifferential === 0
    ? `${winner} kept the rhythm with balanced attacks through ${match.minute}' and no clear late swing.`
    : `${winner} pulled ahead in the closing phases and converted the decisive phase.`;

  const keyStat =
    shotDiff >= 3
      ? `${shotLeader} generated ${shotDiff} more shots than the opponent with ${match.shotsHome + match.shotsAway} total attempts.`
      : `${winner} won a ${possessionLead} while converting ${match.homeScore}-${match.awayScore} in decisive territory.`;

  const discipline =
    cardDiff >= 2
      ? `Discipline tilted the game with ${cardDiff} card spread between teams.`
      : `Card totals stayed controlled with low interruption risk.`;

  const promptHint = prompt.toLowerCase().includes('{favorite_team}')
    ? prompt.replaceAll('{favorite_team}', favoriteTeam)
    : prompt;
  const toneSuffix = promptHint.slice(0, 140);
  const modelSuffix = model.includes('4o') ? ' with model-grade summary polish' : ' with compact summary style';

  return `${openLine} ${resultVerb} ${winner} at ${match.minute}' in a ${match.homeScore}–${match.awayScore} story, ${fanFocus}. ${momentum} ${keyStat} ${discipline} ${closeLine}${modelSuffix}. Coach-style guidance: ${toneSuffix}.`;
}

export default function App({
  clientSideId: envClientSideId = '',
  launchDarklyEnabled = false,
}) {
  // Core app state. Flags and events are derived later and then passed into components:
  // - activeContext controls who is being evaluated in LaunchDarkly
  // - matches/statClicks drive live UI state and experiment metrics
  const [matches, setMatches] = useState(initialMatches);
  const [activeContext, setActiveContext] = useState({
    key: 'demo-user-001',
    name: 'Demo User',
    country: 'US',
    subscription_tier: 'free',
    favorite_team: 'USA',
    beta_tester: false,
  });
  const [contextDraft, setContextDraft] = useState(activeContext);
  const [statsClicks, setStatsClicks] = useState({ table: 0, cards: 0 });
  const [recapLoading, setRecapLoading] = useState(null);
  const [recapText, setRecapText] = useState('');
  const [recapError, setRecapError] = useState('');
  const [ldState, setLdState] = useState('Disconnected');
  // Guard for idempotent exposure tracking so we don't over-count when the same
  // context re-renders without any actual segment changes.
  const predictorExposureTracked = useRef(new Set());

  // LD client hook from LaunchDarkly React provider:
  // identify() = update context after user edits
  // track() = emit custom analytics events for experiments/feature behavior
  const ldClient = useLDClient();
  // useFlags() returns the current evaluated flag payload for the active context.
  const rawFlags = useFlags();
  const clientSideId = (envClientSideId || '').trim();
  const isPlaceholderKey =
    !clientSideId || clientSideId === 'REPLACE_WITH_CLIENT_SIDE_ID' || clientSideId.includes('REPLACE');
  const safeFlags = rawFlags || {};
  // Explicitly list the 3 required LaunchDarkly flags so snapshot shows expected coverage.
  const expectedFlagKeys = ['live-match-predictor', 'stats-layout-variant', 'match-recap-ai-config'];
  const presentExpectedFlags = expectedFlagKeys.filter((key) => {
    const legacy = key;
    const camel = key.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    return Object.prototype.hasOwnProperty.call(safeFlags, legacy) || Object.prototype.hasOwnProperty.call(safeFlags, camel);
  });
  // Normalize cross-format flag payload into stable, component-friendly values:
  // - boolean normalization for live-match-predictor
  // - variant parsing for stats-layout-variant
  // - AI config parsing for match-recap-ai-config
  const flags = normalizeFlags(safeFlags);
  const flagState = {
    predictor: flags.liveMatchPredictor,
    layout: flags.statsLayout,
    aiEnabled: flags.recapAiConfig?.enabled,
    aiModel: flags.recapAiConfig?.model || 'n/a',
  };
  const ldStateClass = ldState.toLowerCase().includes('connected') ? 'ok' : 'warn';

  // SDK health banner (LaunchDarkly status in header):
  // this is informational only and does not gate rendering of feature UI.
  useEffect(() => {
    if (!launchDarklyEnabled || !clientSideId || isPlaceholderKey) {
      setLdState('No LD key configured. Edit VITE_LD_CLIENT_SIDE_ID and restart.');
      return;
    }

    if (!ldClient) {
      setLdState('Disconnected');
      return;
    }

    setLdState((prev) => (prev.startsWith('Failed') ? prev : 'Connected'));
  }, [launchDarklyEnabled, clientSideId, isPlaceholderKey, ldClient]);

  // This effect tracks a one-time "predictor-visible" event per user segment.
  // It's wired as LD experiment/feature exposure telemetry.
  useEffect(() => {
    const interval = setInterval(() => {
      setMatches((current) => current.map((match) => simulateLiveUpdate(match)));
    }, 2200);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!ldClient) return;
    if (!flags.liveMatchPredictor) return;

    const userSegment = `${activeContext.key || 'demo-user'}|${activeContext.subscription_tier || 'free'}|${String(
      activeContext.beta_tester,
    )}`;
    const exposureKey = `predictor-visible:${userSegment}`;
    if (predictorExposureTracked.current.has(exposureKey)) return;

    // Track once per context signature when predictor becomes visible.
    predictorExposureTracked.current.add(exposureKey);
    trackEvent(
      'predictor-visible',
      {
      userKey: activeContext.key || 'demo-user',
      subscription_tier: activeContext.subscription_tier,
      beta_tester: Boolean(activeContext.beta_tester),
      favorite_team: activeContext.favorite_team,
      layout_variant: flags.statsLayout,
      has_predictor: true,
      },
      ['live-match-predictor-visible'],
    );
  }, [ldClient, flags.liveMatchPredictor, flags.statsLayout, activeContext.key, activeContext.subscription_tier, activeContext.beta_tester, activeContext.favorite_team]);

  const standings = useMemo(() => buildStandings(matches), [matches]);

  const updateContext = (patch) => setContextDraft((cur) => ({ ...cur, ...patch }));

  const applyContext = async () => {
    const keyInput = `${contextDraft.key || ''}`.trim();
    const fallbackKey = `${(contextDraft.name || 'demo-user').toString().trim().replace(/\s+/g, '-').toLowerCase()}-${contextDraft.country || 'us'}`;
    const nextContext = {
      ...contextDraft,
      key: keyInput || fallbackKey,
      country: (contextDraft.country || 'US').toString().trim() || 'US',
      subscription_tier: (contextDraft.subscription_tier || 'free').toString().trim().toLowerCase(),
      favorite_team: (contextDraft.favorite_team || 'USA').toString().trim() || 'USA',
      beta_tester: Boolean(contextDraft.beta_tester),
    };

    setActiveContext(nextContext);

    if (!ldClient) {
      setLdState('Disconnected');
      return;
    }

    try {
      setLdState('Connecting...');
      // Send the new context to LaunchDarkly.
      // After identify(), useFlags() re-evaluates all three flags for this user and
      // flows into the rest of the UI automatically.
      await ldClient.identify({ kind: 'user', ...nextContext });
      if (typeof ldClient.track === 'function') {
        // Emit a "login" event as a segmentation anchor in analytics.
        ldClient.track('login', {
          userKey: nextContext.key,
          country: nextContext.country,
          subscription_tier: nextContext.subscription_tier,
          favorite_team: nextContext.favorite_team,
          beta_tester: Boolean(nextContext.beta_tester),
        });
      }
      setContextDraft(nextContext);
      setActiveContext(nextContext);
      setLdState('Connected');
    } catch (err) {
      setLdState(`Failed to identify user context: ${err?.message || err}`);
    }
  };

  const recordStatsClick = (layout) => {
    setStatsClicks((cur) => ({
      ...cur,
      [layout]: cur[layout] + 1,
    }));
  };

  // Wrapper around ldClient.track() for experiment metrics and rollback/engagement instrumentation.
  // We emit one base event plus optional aliases so you can keep old/new event names
  // while comparing experiments across dashboard iterations.
  const trackEvent = (eventName, eventData, aliases = []) => {
    if (!ldClient || typeof ldClient.track !== 'function') return;
    const emitted = new Set();
    const emit = (name) => {
      if (emitted.has(name)) return;
      emitted.add(name);
      try {
        ldClient.track(name, eventData);
      } catch (err) {
        console.debug('LD track event failed', { event: name, error: err });
      }
    };
    emit(eventName);
    aliases.forEach(emit);
  };

  // AI recap behavior (enabled/model/prompt) is controlled by match-recap-ai-config flag.
  // This is where LaunchDarkly AI Config directly changes recap behavior without deploys.
  const generateRecap = (match) => {
    setRecapError('');
    setRecapLoading(match.id);
    const config = flags.recapAiConfig || aiDefaults;

    if (!config.enabled) {
      setRecapError('AI recap is disabled for this segment.');
      setRecapLoading(null);
      return;
    }

    const text = buildRecapText(config, match, activeContext);
    const latencyMs = clampValue(450, 300, 900);

    setTimeout(() => {
      setRecapText(text);
      setRecapLoading(null);
    }, latencyMs);
  };

  const handleViewFullStats = (payload) => {
    // Every View Full Stats click contributes to stats-layout experiment metric.
    // Event payload includes the current LD variant and user attributes for analysis in LD.
    recordStatsClick(flags.statsLayout);
    trackEvent(
      'view-full-stats',
      {
        matchId: payload.id,
        homeTeam: payload.match.home,
        awayTeam: payload.match.away,
        layout: flags.statsLayout,
      },
      ['predictor-clicked', 'live-match-predictor-clicked'],
    );
    trackEvent(
      'predictor-clicked',
      {
        matchId: payload.id,
        homeTeam: payload.match.home,
        awayTeam: payload.match.away,
        hasPredictor: flags.liveMatchPredictor,
        userKey: activeContext.key || 'demo-user',
        subscription_tier: activeContext.subscription_tier,
        beta_tester: Boolean(activeContext.beta_tester),
      },
      ['live-match-predictor-clicked'],
    );
    generateRecap(payload.match);
  };

  const handleGenerateFirstMatchRecap = () => {
    if (matches[0]) {
      generateRecap(matches[0]);
    }
  };

  return (
    <div className="page">
      <header className="hero">
        <p className="eyebrow">World Cup Fan Dashboard</p>
        <h1>Real-time Match Tracker for the 2026 World Cup</h1>
        <p className="lede">
          Built to demonstrate LaunchDarkly release control, targeting, experimentation, and AI Configs.
        </p>
        <div className="status">
          <strong>LaunchDarkly status:</strong> <span className={`status-badge ${ldStateClass}`}>{ldState}</span>
          <div className="muted">
            Active context: {activeContext.country}/{activeContext.subscription_tier}/{activeContext.favorite_team} | beta_tester:{' '}
            {String(activeContext.beta_tester)}
          </div>
        </div>
      </header>

      <section className="panel">
        <div className="panel-head">
          <h2>LaunchDarkly live snapshot</h2>
          <span className={`pill ${ldStateClass}`}>{presentExpectedFlags.length}/{expectedFlagKeys.length} flags visible</span>
        </div>
        {/* Section maps each assignment flag to a visible runtime value so demos can call them out quickly. */}
        <div className="flag-grid">
          <article className="flag-card">
            <h3>live-match-predictor</h3>
            <p className="muted">Boolean release gate</p>
            {/* Driven by LD flag: live-match-predictor */}
            <span className={`status-badge ${flagState.predictor ? 'ok' : 'off'}`}>
              {String(flagState.predictor)}
            </span>
          </article>
          <article className="flag-card">
            <h3>stats-layout-variant</h3>
            <p className="muted">Experiment variant</p>
            {/* Driven by LD flag: stats-layout-variant */}
            <span className="status-badge ok">{flagState.layout}</span>
          </article>
          <article className="flag-card">
            <h3>match-recap-ai-config</h3>
            <p className="muted">AI config control</p>
            {/* Driven by LD AI config flag: match-recap-ai-config */}
            <span className={`status-badge ${flagState.aiEnabled ? 'ok' : 'off'}`}>
              enabled: {String(flagState.aiEnabled)}
            </span>
            <span className="muted">model: {flagState.aiModel}</span>
          </article>
        </div>
      </section>

      <ContextLab
        contextDraft={contextDraft}
        onContextChange={updateContext}
        onApplyContext={applyContext}
      />

      <LiveMatches
        matches={matches}
        // LD flag liveMatchPredictor controls predictor visibility inside match cards.
        showPredictor={flags.liveMatchPredictor}
        flagName="live-match-predictor"
        onViewFullStats={handleViewFullStats}
      />

      <StatsExperiment
        matches={matches}
        // LD flag statsLayout controls layout variant for this section.
        statsLayout={flags.statsLayout}
        flagName="stats-layout-variant"
        statsClicks={statsClicks}
      />

      <AIRecapPanel
        // LD JSON config controls this feature's model/prompt/enabled behavior.
        aiConfig={flags.recapAiConfig}
        favoriteTeam={activeContext.favorite_team}
        flagName="match-recap-ai-config"
        isLoading={recapLoading}
        error={recapError}
        recapText={recapText}
        onGenerateRecap={handleGenerateFirstMatchRecap}
      />

      <StandingsPanel sortedStandings={standings} />
    </div>
  );
}
