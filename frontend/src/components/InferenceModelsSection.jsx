import React from "react";
import { Award, BarChart3, CheckCircle2 } from "lucide-react";
import {
  ACTUAL_VS_PREDICTED_FIGURE,
  EMPIRICAL_PROBABILITIES,
  PROBABILITY_FIGURE,
  REGRESSION_EXPERIMENTS,
  STATISTICAL_INFERENCE,
} from "../data/researchData";

export function InferenceModelsSection() {
  return (
    <section
      id="inference-models"
      className="section-block"
      aria-labelledby="inference-models-heading"
    >
      <div className="section-header">
        <div>
          <span className="section-eyebrow">Modules M3, M4, M5 &amp; M6</span>
          <h2 id="inference-models-heading">Statistical Inference &amp; Model Evaluation</h2>
        </div>
        <p className="section-desc">
          Empirical probabilities, population mean inference, and all 8 LinearRegression
          feature-set experiments on the same 80/20 held-out split (<span className="mono">random_state=42</span>).
        </p>
      </div>

      <div className="two-col-grid">
        <article className="surface-card">
          <h3>Empirical Probabilities (M3 · n = 6,926)</h3>
          <div className="prob-list">
            {EMPIRICAL_PROBABILITIES.map((p) => (
              <div key={p.label} className="prob-item">
                <div className="prob-row-top">
                  <span>{p.label}</span>
                  <span className="mono">
                    {p.value} <span className="muted">({p.count})</span>
                  </span>
                </div>
                <div className="prob-bar-track" aria-hidden="true">
                  <div className="prob-bar-fill" style={{ width: p.value }} />
                </div>
              </div>
            ))}
          </div>
          <div className="inline-figure">
            <img
              src={PROBABILITY_FIGURE.src}
              alt={PROBABILITY_FIGURE.title}
              loading="lazy"
            />
            <span className="figure-cell mono">Notebook Cell {PROBABILITY_FIGURE.cell}</span>
          </div>
        </article>

        <div className="stack-col">
          <article className="surface-card">
            <h3>95% Confidence Interval — Population Mean (M4)</h3>
            <div className="ci-box">
              <div className="ci-range mono">
                {STATISTICAL_INFERENCE.confidenceInterval.lower} —{" "}
                {STATISTICAL_INFERENCE.confidenceInterval.upper}
              </div>
              <p className="muted">
                Sample Mean: <span className="mono">{STATISTICAL_INFERENCE.confidenceInterval.mean}</span> ·
                z = <span className="mono">{STATISTICAL_INFERENCE.confidenceInterval.zValue}</span>
              </p>
            </div>
            <p className="warning-text">{STATISTICAL_INFERENCE.confidenceInterval.note}</p>
          </article>

          <article className="surface-card">
            <h3>One-Sample t-Test (M4)</h3>
            <dl className="stats-list">
              <div className="stats-row">
                <dt>Hypothesized Mean (H₀)</dt>
                <dd className="mono">{STATISTICAL_INFERENCE.tTest.hypothesizedMean}</dd>
              </div>
              <div className="stats-row">
                <dt>t-Statistic</dt>
                <dd className="mono">{STATISTICAL_INFERENCE.tTest.tStatistic}</dd>
              </div>
              <div className="stats-row">
                <dt>p-Value (α = 0.05)</dt>
                <dd className="mono">{STATISTICAL_INFERENCE.tTest.pValue}</dd>
              </div>
            </dl>
            <p className="conclusion-note">{STATISTICAL_INFERENCE.tTest.conclusion}</p>
          </article>
        </div>
      </div>

      <article className="surface-card">
        <div className="card-header-row">
          <BarChart3 size={18} className="accent-icon" aria-hidden="true" />
          <h3>8 LinearRegression Feature-Set Experiments (M5)</h3>
        </div>
        <p className="muted section-subnote">
          All eight experiments use <code className="mono">sklearn.linear_model.LinearRegression()</code>{" "}
          with varying feature sets (not eight different ML algorithms). R² measures explained
          variance on the held-out split (<span className="mono">n = 1,386</span>), not percentage
          prediction accuracy. Stage 1 reproduced Model 8 in Python 3.13.9 / scikit-learn 1.7.2 /
          SciPy 1.16.3 with matching <span className="mono">R² = 0.804025</span>.
        </p>

        <div className="r2-chart" aria-label="R-squared comparison across 8 models">
          {REGRESSION_EXPERIMENTS.map((exp) => (
            <div key={exp.model} className={`r2-row ${exp.selected ? "is-selected" : ""}`}>
              <div className="r2-label">
                <span>{exp.model}</span>
                <span className="mono">{exp.r2.toFixed(3)}</span>
              </div>
              <div className="r2-track" aria-hidden="true">
                <div
                  className={`r2-fill ${exp.selected ? "is-selected" : ""}`}
                  style={{ width: `${exp.r2 * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="table-scroll" tabIndex={0} role="region" aria-label="Regression comparison table">
          <table className="data-table">
            <thead>
              <tr>
                <th>Model</th>
                <th>Features</th>
                <th>MAE</th>
                <th>MSE</th>
                <th>RMSE</th>
                <th>R² Score</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {REGRESSION_EXPERIMENTS.map((exp) => (
                <tr key={exp.model} className={exp.selected ? "row-selected" : ""}>
                  <td>{exp.model}</td>
                  <td className="mono">{exp.features}</td>
                  <td className="mono">{exp.mae}</td>
                  <td className="mono">{exp.mse}</td>
                  <td className="mono">{exp.rmse}</td>
                  <td className="mono">{exp.r2.toFixed(3)}</td>
                  <td>
                    {exp.selected ? (
                      <span className="selected-badge">
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span>Selected</span>
                      </span>
                    ) : (
                      <span className="muted">Baseline</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <article className="surface-card actual-vs-pred-card">
        <div className="card-header-row">
          <Award size={18} className="accent-icon" aria-hidden="true" />
          <h3>{ACTUAL_VS_PREDICTED_FIGURE.title} (M6 · Cell {ACTUAL_VS_PREDICTED_FIGURE.cell})</h3>
        </div>
        <p className="muted">{ACTUAL_VS_PREDICTED_FIGURE.caption}</p>
        <div className="actual-vs-pred-img">
          <img
            src={ACTUAL_VS_PREDICTED_FIGURE.src}
            alt={ACTUAL_VS_PREDICTED_FIGURE.title}
            loading="lazy"
          />
        </div>
      </article>
    </section>
  );
}
