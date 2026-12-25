import React, { useState, useSyncExternalStore } from 'react';
import { getSnapshot, subscribe } from './adapters/telemetryStore.js';
import './app.css';

const screens = ['Garage', 'HUD', 'Settings', 'Results'];

function useTelemetrySnapshot() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

function Garage() {
  return <section className="app-panel" aria-labelledby="garage-title">
    <p className="eyebrow">VEHICLE CONTROL</p>
    <h2 id="garage-title">Garage</h2>
    <p className="muted">The vehicle selection interface will connect to the existing garage runtime in a later integration phase.</p>
    <div className="vehicle-placeholder" role="status">Vehicle preview is not connected yet</div>
  </section>;
}

function Hud({ telemetry }) {
  const metrics = [
    ['Speed', telemetry.speedKmh == null ? '—' : `${Math.round(telemetry.speedKmh)} km/h`],
    ['Gear', telemetry.gear == null ? '—' : telemetry.gear],
    ['Lap', telemetry.lap == null ? '—' : telemetry.lap],
    ['Position', telemetry.position == null ? '—' : telemetry.position]
  ];
  return <section className="app-panel" aria-labelledby="hud-title">
    <p className="eyebrow">LIVE PRESENTATION</p>
    <h2 id="hud-title">Race HUD</h2>
    <p className="muted">Read-only telemetry snapshot. Simulation and rendering remain outside React.</p>
    <div className="metric-grid">{metrics.map(([label, value]) =>
      <article className="metric" key={label}><span>{label}</span><strong>{value}</strong></article>
    )}</div>
  </section>;
}

function Settings() {
  return <section className="app-panel" aria-labelledby="settings-title">
    <p className="eyebrow">PREFERENCES</p>
    <h2 id="settings-title">Settings</h2>
    <p className="muted">Settings controls will be connected through explicit runtime commands. No simulation values are changed here.</p>
  </section>;
}

function Results({ telemetry }) {
  return <section className="app-panel" aria-labelledby="results-title">
    <p className="eyebrow">SESSION SUMMARY</p>
    <h2 id="results-title">Results</h2>
    <div className="metric-grid">
      <article className="metric"><span>Final position</span><strong>{telemetry.position ?? '—'}</strong></article>
      <article className="metric"><span>Best lap</span><strong>{telemetry.bestLap ?? '—'}</strong></article>
    </div>
    <p className="muted">Results are displayed only when published by the race runtime.</p>
  </section>;
}

export default function App() {
  const [activeScreen, setActiveScreen] = useState('Garage');
  const telemetry = useTelemetrySnapshot();

  return <main className="gt-app">
    <header className="app-header">
      <div><p className="eyebrow">GT3 RACING PROJECT</p><h1>Race Control</h1></div>
      <span className="phase-tag">FOUNDATION / PHASE A</span>
    </header>
    <nav className="app-nav" aria-label="Application sections">
      {screens.map(screen => <button
        className={activeScreen === screen ? 'nav-button active' : 'nav-button'}
        key={screen}
        type="button"
        aria-current={activeScreen === screen ? 'page' : undefined}
        onClick={() => setActiveScreen(screen)}
      >{screen}</button>)}
    </nav>
    {activeScreen === 'Garage' && <Garage />}
    {activeScreen === 'HUD' && <Hud telemetry={telemetry} />}
    {activeScreen === 'Settings' && <Settings />}
    {activeScreen === 'Results' && <Results telemetry={telemetry} />}
    <footer className="app-footer">Presentation layer only · Existing race runtime remains authoritative</footer>
  </main>;
}
