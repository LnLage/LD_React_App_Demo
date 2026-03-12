import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LDProvider } from 'launchdarkly-react-client-sdk';
import App from './App';
import './styles.css';

const clientSideId = (import.meta.env.VITE_LD_CLIENT_SIDE_ID || '').trim();
const defaultContext = {
  kind: 'user',
  key: 'demo-user-001',
  name: 'Demo User',
  country: 'US',
  subscription_tier: 'free',
  favorite_team: 'USA',
  beta_tester: false,
};

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* 
      LDProvider initializes the LaunchDarkly React SDK client and provides it
      to the component tree.
      launchDarklyEnabled in App is passed for local debug messaging only; all
      feature evaluation comes from LDProvider context + hooks below.
      The context object is the initial targeting context used for:
      - rollout/release rules (e.g., subscription/premium)
      - attribute-based targeting (country, beta_tester, etc.)
      - experiment segmentation (stats layout / feature exposure)
    */}
    <LDProvider clientSideID={clientSideId} context={defaultContext}>
      <App
        clientSideId={clientSideId}
        launchDarklyEnabled={Boolean(clientSideId && !clientSideId.includes('REPLACE'))}
      />
    </LDProvider>
  </StrictMode>
);
