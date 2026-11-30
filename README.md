# MOTORIQ — Vehicle Price Analysis & Prediction System

**Automotive Intelligence. Driven by Data.**

MOTORIQ is a full-stack automotive analytics, statistical research, and machine learning regression application built on the preserved academic **Vehicle Price Analysis (MFDSA End-Sem Project)** study. It presents the original exploratory data analysis, probability analysis, statistical inference, and eight `LinearRegression` feature-set experiments alongside a live, stateless inference studio powered by the exact reproduced **Model 8**.

- **Live Frontend (Vercel Hobby):** https://motoriq-weld.vercel.app
- **Live Backend API (Render Free):** https://motoriq-backend-ye6d.onrender.com
- **API Health Check:** https://motoriq-backend-ye6d.onrender.com/health
- **Model Metadata Contract:** https://motoriq-backend-ye6d.onrender.com/api/v1/metadata

---

## Application Sections

1. **Overview** — Project objective, 6 core KPIs (`8,128` raw records, `6,926` cleaned records, `1,202` duplicates removed, `8` experiments, `0.804` Model 8 R², `1,383` encoded features), 9-step data science workflow, stateless architecture summary, and educational disclaimer.
2. **Dataset & EDA** — 13-column schema, descriptive statistics (`mean ₹5,17,271`, `median ₹4,00,000`, `std ₹5,19,767`, `max_power r = 0.69`), preprocessing/outlier-retention notes, and all 8 unaltered EDA PNG figures extracted from `Vehicle_Price_Analysis.ipynb` with an Escape-closable enlarged viewer.
3. **Inference & Models** — Empirical probabilities, 95% population mean confidence interval (`₹5,05,029`–`₹5,29,512`), one-sample t-test (`H₀: μ = ₹5,00,000`, `t = 2.765`, `p = 0.0057`), all 8 `LinearRegression` feature-set experiments table + R² comparison chart, and the Cell 61 `Actual vs Predicted` plot.
4. **Price Prediction (MOTORIQ Valuation Studio)** — Metadata-driven form for all 12 original inputs, searchable dependent brand (`32`) and historical model (`1,336`) selectors, verified Stage 1 example profiles, raw un-clamped INR + Lakh output, rare-category & CNG/LPG mileage disclosures, and an expandable live API Request/Response Inspector.

---

## Original Academic Research & Model 8 Contract

### Dataset & Preprocessing
- **Source:** CarDekho vehicle listings (`Car details v3.csv`, `8,128` raw rows × `13` columns; `1,202` exact duplicates removed → `6,926` cleaned rows; target `selling_price` in INR).
- **Cleaning Order:** Numeric median imputation → object mode imputation → duplicate removal & index reset → unit string stripping (`' kmpl'`, `' CC'`, `' bhp'`) with `pd.to_numeric(..., errors='coerce')` → second numeric median imputation → outlier retention.
- **Feature Engineering:** `km_per_year = km_driven / (2026 - year + 1)` (fixed reference year `2026`), `brand` (`name.str.split().str[0]`), `car_model` (`name.str.split().str[1:4].str.join('_')`), and `pd.get_dummies(..., drop_first=True)`.

### Regression Experiments (`train_test_split(test_size=0.2, random_state=42)`)
All eight experiments evaluate `sklearn.linear_model.LinearRegression()` across different feature sets (not eight different ML algorithms) on the same `5,540` train / `1,386` held-out split:

| Model | Features | MAE | RMSE | R² Score | Selected |
|---|---:|---:|---:|---:|:---:|
| **Model 8 (Full Model + Brand + Vehicle Model)** | **1,383** | **₹87,969** | **₹2,07,320** | **0.804** | **Yes** |
| Model 6 (Categorical Features Added) | 10 | ₹1,71,915 | ₹3,09,648 | 0.563 | — |
| Model 3 (Engine + Max Power + Year) | 3 | ₹1,76,112 | ₹3,10,040 | 0.562 | — |
| Model 7 (Seller and Owner Added) | 16 | ₹1,71,757 | ₹3,15,179 | 0.547 | — |
| Model 5 (Numerical + Mileage + Seats) | 6 | ₹1,76,972 | ₹3,15,474 | 0.546 | — |
| Model 4 (Top Numerical Features) | 4 | ₹1,78,530 | ₹3,15,922 | 0.545 | — |
| Model 1 (Max Power) | 1 | ₹2,16,892 | ₹3,51,553 | 0.436 | — |
| Model 2 (Engine + Max Power) | 2 | ₹2,16,994 | ₹3,52,019 | 0.435 | — |

- **Model Identifier:** `MOTORIQ_LinearRegression_Model8_v1` (Schema `1.0.0`)
- **Reproduced Metrics (Python `3.13.9`, `scikit-learn 1.7.2`, `scipy 1.16.3`, `numpy 2.3.5`):** `R² = 0.804025`, `MAE = ₹87,968.94`, `RMSE = ₹2,07,319.86`, `MSE = 42,981,525,730`.
- **Artifact Integrity:** `artifacts/model_bundle.joblib` (`47,918` bytes) is verified against trusted SHA-256 `829EE0C259838C265ABF3E08B7CF788C6C27B9FF45845E1A40C32E9D22817C22` and `feature_names_in_` before deserialization.

---

## API Endpoints & Example

- `GET /health` — Readiness and loaded model version (`503` if unavailable/corrupted).
- `GET /api/v1/metadata` — Supported brands, valid `brand_to_models` pairings, category enums, observed numeric bounds, `category_support` (`2` unseen brands, `101` unseen `car_model`s), and model metrics.
- `POST /api/v1/predict` — Stateless inference with strict Pydantic validation and pure-ASGI `16 KB` body limit.

```json
// POST /api/v1/predict
{
  "brand": "Maruti",
  "car_model": "Swift_Dzire_VDI",
  "year": 2014,
  "km_driven": 145500,
  "engine": 1248,
  "max_power": 74.0,
  "mileage": 23.4,
  "seats": 5,
  "fuel": "Diesel",
  "transmission": "Manual",
  "seller_type": "Individual",
  "owner": "First Owner"
}
```

```json
{
  "status": "ok",
  "predicted_price_inr": 486538.30447497964,
  "model_version": "MOTORIQ_LinearRegression_Model8_v1",
  "schema_version": "1.0.0",
  "warnings": []
}
```

---

## Repository Structure

```text
├── .python-version                      # 3.13.9 runtime pin for Render
├── artifacts/
│   ├── model_bundle.joblib              # Serialized Model 8 + vocabulary
│   └── model_metadata.json              # Full schema, metrics, and hashes
├── backend/
│   ├── main.py                          # FastAPI app, CORS, ASGI 16 KB limit
│   ├── model_service.py                 # SHA-256 verification & 1,383-feature encoder
│   ├── schemas.py                       # Strict Pydantic request/response schemas
│   ├── train_export.py                  # Exact notebook Model 8 reproduction script
│   ├── requirements-inference.txt       # Minimal production runtime dependencies
│   └── requirements-dev.txt             # Development & test dependencies
├── frontend/
│   ├── public/figures/                  # 10 unaltered PNGs extracted from notebook
│   ├── src/                             # React + Vite MOTORIQ application
│   └── package.json
├── tests/
│   └── test_api.py                      # 30 pytest API, validation & parity tests
├── Vehicle_Price_Analysis.ipynb         # Preserved original academic notebook
├── Vehicle Price Analysis Presentation.pptx
├── Vehicle_Price_Analysis_Final_Report.docx
├── Vehicle_Price_Analysis_Final_Report.pdf
└── Vehicle_Price_Analysis_Py_Code.pdf
```

---

## Local Setup & Testing

### Backend (from repository root)
```powershell
python -m venv .venv
.\.venv\Scripts\pip.exe install -r backend\requirements-dev.txt
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend (`frontend/`)
```powershell
cd frontend
npm install
# Create .env.local with: VITE_API_URL=http://127.0.0.1:8000
npm run dev
npm test
npm run build
```

*(To re-run `backend/train_export.py` or held-out dataset parity tests locally, place the CarDekho `Car details v3.csv` file at `archive/Car details v3.csv`. Production inference does not require the CSV.)*

---

## Methodological Limitations & Disclaimers

- **Educational & Historical Data Only:** MOTORIQ is an educational regression demonstration trained on historical CarDekho listings (`1983–2020`), **not** a certified vehicle appraisal or real-time market valuation platform.
- **R² vs Accuracy:** `R² = 0.804` measures variance explained on the held-out split (`n = 1,386`), not percentage prediction accuracy.
- **Confidence Interval Scope:** The `95%` confidence interval (`₹5,05,029`–`₹5,29,512`) estimates the **dataset population mean** selling price, not an individual vehicle prediction interval.
- **Unconstrained OLS Negative Outputs:** `Model 8` can produce negative estimates for extreme/out-of-distribution inputs (e.g., `34` negative predictions on the `1,386`-row test split); raw outputs are preserved un-clamped with an explicit warning.
- **Mixed-Unit Mileage Preprocessing:** The original notebook stripped `' kmpl'` only, coercing CNG/LPG `' km/kg'` strings to `NaN` before median imputation.
- **Rare Categories & Fixed Year:** `2` brands and `101` `car_model`s had zero occurrences in the `80%` training split; `km_per_year` uses the fixed `2026` academic reference year.
- **Dataset Licensing:** `archive/Car details v3.csv` is gitignored because explicit public redistribution permission has not been established for the scraped listings.
- **Free-Tier Cold Starts:** Render Free instances sleep after inactivity; initial wake-up requests may take up to ~60 seconds.
