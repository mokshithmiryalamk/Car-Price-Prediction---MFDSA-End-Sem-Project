import React, { useState } from "react";
import { Menu, X } from "lucide-react";
import { BrandMark } from "./BrandMark";

export const NAV_ITEMS = [
  { id: "overview", label: "Overview" },
  { id: "dataset-eda", label: "Dataset & EDA" },
  { id: "inference-models", label: "Inference & Models" },
  { id: "valuation-studio", label: "Price Prediction" },
];

export function Navbar({ activeSection, onSelectSection, apiHealthy }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleNav = (id) => {
    onSelectSection(id);
    setMenuOpen(false);
  };

  return (
    <header className="site-header">
      <div className="container header-inner">
        <a
          href="#overview"
          className="brand-link"
          onClick={(e) => {
            e.preventDefault();
            handleNav("overview");
          }}
        >
          <BrandMark size={34} />
          <div className="brand-text">
            <span className="brand-wordmark">
              MOTOR<span className="brand-accent">IQ</span>
            </span>
            <span className="brand-tagline">Automotive Intelligence. Driven by Data.</span>
          </div>
        </a>

        <nav className="desktop-nav" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`nav-link ${active ? "is-active" : ""}`}
                aria-current={active ? "page" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.id);
                }}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="header-actions">
          <span
            className={`status-pill ${apiHealthy === true ? "is-online" : apiHealthy === false ? "is-offline" : "is-checking"}`}
            title="FastAPI Inference Service Status"
          >
            <span className="status-dot" aria-hidden="true" />
            <span>
              {apiHealthy === true
                ? "API Ready"
                : apiHealthy === false
                  ? "API Offline"
                  : "Checking API"}
            </span>
          </span>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav id="mobile-nav-drawer" className="mobile-nav" aria-label="Mobile navigation">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`mobile-nav-link ${active ? "is-active" : ""}`}
                aria-current={active ? "page" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.id);
                }}
              >
                {item.label}
              </a>
            );
          })}
        </nav>
      )}
    </header>
  );
}
