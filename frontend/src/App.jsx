import React, { useCallback, useEffect, useState } from "react";
import { DatasetEdaSection } from "./components/DatasetEdaSection";
import { InferenceModelsSection } from "./components/InferenceModelsSection";
import { NAV_ITEMS, Navbar } from "./components/Navbar";
import { OverviewSection } from "./components/OverviewSection";
import { ValuationStudio } from "./components/ValuationStudio";
import { fetchMetadata } from "./services/api";

const VALID_IDS = new Set(NAV_ITEMS.map((item) => item.id));

function readInitialHash() {
  const hash = window.location.hash.replace(/^#/, "");
  return VALID_IDS.has(hash) ? hash : "overview";
}

export function App() {
  const [activeSection, setActiveSection] = useState(readInitialHash);
  const [metadata, setMetadata] = useState(null);
  const [metadataLoading, setMetadataLoading] = useState(true);
  const [metadataError, setMetadataError] = useState(null);

  const loadContract = useCallback(async () => {
    setMetadataLoading(true);
    setMetadataError(null);
    try {
      const data = await fetchMetadata();
      setMetadata(data);
    } catch (err) {
      setMetadata(null);
      setMetadataError(err?.message || "Unable to connect to the MOTORIQ backend.");
    } finally {
      setMetadataLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContract();
  }, [loadContract]);

  useEffect(() => {
    const onHashChange = () => {
      const next = readInitialHash();
      setActiveSection(next);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const handleSelectSection = (id) => {
    setActiveSection(id);
    if (window.location.hash !== `#${id}`) {
      window.history.pushState(null, "", `#${id}`);
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const apiHealthy = metadataLoading ? null : Boolean(metadata && !metadataError);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Navbar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        apiHealthy={apiHealthy}
      />

      <main id="main-content" className="container main-content">
        <OverviewSection onNavigate={handleSelectSection} />
        <DatasetEdaSection />
        <InferenceModelsSection />
        <ValuationStudio
          metadata={metadata}
          metadataLoading={metadataLoading}
          metadataError={metadataError}
          onRetryMetadata={loadContract}
        />
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>MOTORIQ — Vehicle Price Analysis &amp; Prediction System</span>
          <span className="muted">
            Preserved Model 8 OLS LinearRegression · Educational Research Console
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
