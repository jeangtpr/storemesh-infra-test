import React, { useCallback, useEffect, useState } from "react";

export default function App() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const checkHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/health/");
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}`);
      }
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setError(err.message || "Unable to reach /api/health/");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const dbConnected = health?.database === "connected";

  return (
    <main className="page">
      <header className="header">
        <h1>StoreMesh Infrastructure Stack</h1>
        <p>Nginx Reverse Proxy &rarr; React.js &rarr; Django 4.2 &rarr; PostgreSQL 15.2</p>
      </header>

      <section className="card">
        <div className="card-top">
          <h2>Live Health Check</h2>
          <button type="button" onClick={checkHealth} disabled={loading}>
            {loading ? "Checking..." : "Re-check"}
          </button>
        </div>

        {error && (
          <p className="banner error">API check failed: {error}</p>
        )}

        <ul className="status-list">
          <li>
            <span>Nginx Reverse Proxy</span>
            <span className="badge ok">Routing :80</span>
          </li>
          <li>
            <span>React.js Frontend</span>
            <span className="badge ok">Serving :3000</span>
          </li>
          <li>
            <span>Django Backend</span>
            <span className={`badge ${health?.status === "ok" ? "ok" : error ? "bad" : "pending"}`}>
              {health ? `Django ${health.django_version} (:8000)` : error ? "Unavailable" : "Checking..."}
            </span>
          </li>
          <li>
            <span>PostgreSQL Database</span>
            <span className={`badge ${dbConnected ? "ok" : error ? "bad" : "pending"}`}>
              {dbConnected ? "Connected (:5432)" : error ? "Disconnected" : "Checking..."}
            </span>
          </li>
        </ul>

        {health?.postgres_version && (
          <p className="meta">
            <strong>PostgreSQL version:</strong> {health.postgres_version}
          </p>
        )}

        <div className="links">
          <a href="/api/health/" target="_blank" rel="noreferrer">GET /api/health/</a>
          <a href="/api/info/" target="_blank" rel="noreferrer">GET /api/info/</a>
          <a href="/admin/" target="_blank" rel="noreferrer">Django Admin (/admin/)</a>
        </div>
      </section>
    </main>
  );
}
