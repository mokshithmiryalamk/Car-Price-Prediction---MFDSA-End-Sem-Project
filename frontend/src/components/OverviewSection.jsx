import React from "react";
import { ArrowRight, Cpu, Database, ExternalLink, FileCode2, Info, Layers } from "lucide-react";
import { GITHUB_REPO_URL, OVERVIEW_KPIS, WORKFLOW_STEPS } from "../data/researchData";

export function OverviewSection({ onNavigate }) {
  return (
    <section id="overview" className="section-block" aria-labelledby="overview-heading">
      <div className="hero-panel">
        <div className="hero-badge">MFDSA Academic Research Console &amp; Live Inference</div>
        <h1 id="overview-heading" className="hero-title">
          MOTORIQ — Vehicle Price Analysis &amp; Prediction System
        </h1>
        <p className="hero-subtitle">
          Automotive Intelligence. Driven by Data. Preserves the complete Vehicle Price Analysis
          statistical study and connects the original Model 8 Linear Regression (1,383 features) to
          a stateless FastAPI prediction backend.
        </p>
        <div className="hero-cta-row">
          <button
            type="button"
            className="btn-primary"
            onClick={() => onNavigate("valuation-studio")}
          >
            <span>Open Price Prediction Studio</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
          >
            <span>Original GitHub Repository</span>
            <ExternalLink size={15} aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="kpi-grid" role="list" aria-label="Research key performance indicators">
        {OVERVIEW_KPIS.map((kpi) => (
          <article key={kpi.label} className="kpi-card" role="listitem">
            <span className="kpi-label">{kpi.label}</span>
            <strong className="kpi-value mono">{kpi.value}</strong>
            <span className="kpi-detail">{kpi.detail}</span>
          </article>
        ))}
      </div>

      <div className="two-col-grid">
        <article className="surface-card">
          <div className="card-header-row">
            <Layers size={18} className="accent-icon" aria-hidden="true" />
            <h2>Original Data Science Workflow</h2>
          </div>
          <ol className="workflow-list">
            {WORKFLOW_STEPS.map((item) => (
              <li key={item.step} className="workflow-item">
                <span className="workflow-step mono">{item.step}</span>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </article>

        <div className="stack-col">
          <article className="surface-card">
            <div className="card-header-row">
              <Cpu size={18} className="accent-icon" aria-hidden="true" />
              <h2>Stateless System Architecture</h2>
            </div>
            <ul className="arch-list">
              <li>
                <FileCode2 size={16} aria-hidden="true" />
                <div>
                  <strong>React + Vite Console (Local Dev / Future Vercel Hobby)</strong>
                  <p>Presents preserved research visuals and validates 12 vehicle inputs from live API metadata.</p>
                </div>
              </li>
              <li>
                <Cpu size={16} aria-hidden="true" />
                <div>
                  <strong>Stateless FastAPI Backend (Local Dev / Future Render Free)</strong>
                  <p>Computes fixed-2026 <code className="mono">km_per_year</code>, aligns 1,383 features, and runs inference.</p>
                </div>
              </li>
              <li>
                <Database size={16} aria-hidden="true" />
                <div>
                  <strong>Trusted Model 8 Artifact (<code className="mono">model_bundle.joblib</code>)</strong>
                  <p>SHA-256 verified OLS LinearRegression bundle; zero database or user account persistence.</p>
                </div>
              </li>
            </ul>
            <p className="status-note">
              Current status: Local full-stack integration active. Cloud deployment to Render Free
              and Vercel Hobby is scheduled for Stage 3.
            </p>
          </article>

          <aside className="notice-card" aria-label="Educational and historical data disclaimer">
            <Info size={18} className="accent-icon" aria-hidden="true" />
            <div>
              <strong>Historical-Data &amp; Educational Disclaimer</strong>
              <p>
                MOTORIQ is an educational regression demonstration trained on historical CarDekho
                listings (1983–2020), not a certified vehicle appraisal or current-market valuation
                service.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
