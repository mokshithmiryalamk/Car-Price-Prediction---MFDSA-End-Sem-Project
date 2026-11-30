import React, { useEffect, useState } from "react";
import { Expand, Table2, X } from "lucide-react";
import { DATASET_SCHEMA, DESCRIPTIVE_STATS, EDA_FIGURES } from "../data/researchData";

export function DatasetEdaSection() {
  const [activeFigure, setActiveFigure] = useState(null);

  useEffect(() => {
    if (!activeFigure) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setActiveFigure(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeFigure]);

  return (
    <section id="dataset-eda" className="section-block" aria-labelledby="dataset-eda-heading">
      <div className="section-header">
        <div>
          <span className="section-eyebrow">Modules M1 &amp; M2</span>
          <h2 id="dataset-eda-heading">Dataset &amp; Exploratory Data Analysis</h2>
        </div>
        <p className="section-desc">
          Raw dataset: <span className="mono">8,128 × 13</span> rows/columns → Cleaned:{" "}
          <span className="mono">6,926 × 13</span> after dropping{" "}
          <span className="mono">1,202</span> exact duplicates. Target:{" "}
          <span className="mono">selling_price</span> (INR).
        </p>
      </div>

      <div className="two-col-grid">
        <article className="surface-card">
          <div className="card-header-row">
            <Table2 size={18} className="accent-icon" aria-hidden="true" />
            <h3>Descriptive Statistics (Cleaned n = 6,926)</h3>
          </div>
          <dl className="stats-list">
            {DESCRIPTIVE_STATS.map((item) => (
              <div key={item.metric} className="stats-row">
                <dt>{item.metric}</dt>
                <dd className="mono">{item.value}</dd>
              </div>
            ))}
          </dl>
        </article>

        <article className="surface-card">
          <h3>Preserved Preprocessing &amp; Feature Engineering</h3>
          <ul className="bullet-list">
            <li>
              <strong>Missing-Value Imputation:</strong> Numeric columns imputed with{" "}
              <code className="mono">median</code>; object columns with <code className="mono">mode[0]</code>.
            </li>
            <li>
              <strong>Unit Stripping:</strong> Stripped <code className="mono">&apos; kmpl&apos;</code>,{" "}
              <code className="mono">&apos; CC&apos;</code>, and <code className="mono">&apos; bhp&apos;</code>{" "}
              via <code className="mono">pd.to_numeric(..., errors=&apos;coerce&apos;)</code>, followed by
              second median imputation (87 CNG/LPG <code className="mono">km/kg</code> rows coerced &amp; imputed).
            </li>
            <li>
              <strong>Outlier Retention:</strong> Boxplot outliers in{" "}
              <code className="mono">selling_price</code>, <code className="mono">km_driven</code>, and{" "}
              <code className="mono">max_power</code> were identified and retained.
            </li>
            <li>
              <strong>Fixed Reference Year (2026):</strong>{" "}
              <code className="mono">km_per_year = km_driven / (2026 - year + 1)</code>, plus{" "}
              <code className="mono">brand</code> and <code className="mono">car_model</code> extracted from{" "}
              <code className="mono">name</code>.
            </li>
          </ul>
        </article>
      </div>

      <article className="surface-card">
        <h3>Original 13-Column Dataset Schema</h3>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Dataset schema table">
          <table className="data-table">
            <thead>
              <tr>
                <th>Column</th>
                <th>Type</th>
                <th>Role</th>
                <th>Original Handling &amp; Range</th>
              </tr>
            </thead>
            <tbody>
              {DATASET_SCHEMA.map((col) => (
                <tr key={col.name}>
                  <td className="mono">{col.name}</td>
                  <td className="mono muted">{col.type}</td>
                  <td>{col.role}</td>
                  <td>{col.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <div className="figures-header">
        <h3>Original EDA Visualizations (Cells 22–32)</h3>
        <span className="muted">Unaltered PNG outputs extracted from Vehicle_Price_Analysis.ipynb</span>
      </div>

      <div className="figures-grid">
        {EDA_FIGURES.map((fig) => (
          <article key={fig.id} className="figure-card">
            <div className="figure-img-wrap">
              <img src={fig.src} alt={fig.title} loading="lazy" />
              <button
                type="button"
                className="figure-expand-btn"
                aria-label={`Enlarge ${fig.title}`}
                onClick={() => setActiveFigure(fig)}
              >
                <Expand size={15} aria-hidden="true" />
                <span>Enlarge</span>
              </button>
            </div>
            <div className="figure-meta">
              <span className="figure-cell mono">Notebook Cell {fig.cell}</span>
              <h4>{fig.title}</h4>
              <p>{fig.caption}</p>
            </div>
          </article>
        ))}
      </div>

      {activeFigure && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="figure-modal-title"
          onClick={() => setActiveFigure(null)}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="figure-cell mono">Notebook Cell {activeFigure.cell}</span>
                <h3 id="figure-modal-title">{activeFigure.title}</h3>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close enlarged figure"
                onClick={() => setActiveFigure(null)}
                autoFocus
              >
                <X size={20} />
              </button>
            </div>
            <img src={activeFigure.src} alt={activeFigure.title} className="modal-img" />
            <p className="modal-caption">{activeFigure.caption}</p>
          </div>
        </div>
      )}
    </section>
  );
}
