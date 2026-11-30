export const GITHUB_REPO_URL =
  "https://github.com/mokshithmiryalamk/Car-Price-Prediction---MFDSA-End-Sem-Project";

export const OVERVIEW_KPIS = [
  { label: "Original Records", value: "8,128", detail: "Raw CarDekho v3 CSV rows" },
  { label: "Cleaned Records", value: "6,926", detail: "After exact deduplication" },
  { label: "Duplicates Removed", value: "1,202", detail: "14.79% duplicate rows dropped" },
  { label: "Regression Experiments", value: "8", detail: "Feature-set LinearRegression runs" },
  { label: "Model 8 R² Score", value: "0.804", detail: "Explained variance on held-out split" },
  { label: "Encoded Features", value: "1,383", detail: "7 numeric + 1,376 one-hot columns" },
];

export const WORKFLOW_STEPS = [
  { step: "01", title: "Dataset Acquisition", detail: "8,128 vehicle listings across 13 attributes (INR)." },
  { step: "02", title: "Data Preprocessing", detail: "Median/mode imputation, 1,202 duplicates dropped, unit stripping." },
  { step: "03", title: "Exploratory Analysis", detail: "Skewness, correlation heatmap (max_power r = 0.69), outlier retention." },
  { step: "04", title: "Probability Analysis", detail: "Empirical distributions across fuel, transmission, owner, seller." },
  { step: "05", title: "Statistical Inference", detail: "95% population mean CI and one-sample t-test (H₀: μ = ₹5,00,000)." },
  { step: "06", title: "Regression Experiments", detail: "8 progressive LinearRegression feature-set evaluations (80/20 split)." },
  { step: "07", title: "Model 8 Selection", detail: "Highest R² (0.804) & lowest RMSE (₹2,07,320) selected." },
  { step: "08", title: "Serialized Artifact", detail: "Deterministic joblib bundle with SHA-256 verification." },
  { step: "09", title: "Stateless FastAPI", detail: "Validated live inference endpoint with 1,383-feature alignment." },
];

export const DATASET_SCHEMA = [
  { name: "name", type: "object (text)", role: "Feature source", notes: "Split into brand (token 0) and car_model (tokens 1–3)." },
  { name: "year", type: "int64", role: "Predictor", notes: "Manufacturing year (1983–2020) and km_per_year input." },
  { name: "selling_price", type: "int64", role: "Target (INR)", notes: "Range ₹29,999 to ₹1,00,00,000; mean ₹5,17,271." },
  { name: "km_driven", type: "int64", role: "Predictor", notes: "Odometer reading (1 to 2,360,457 km)." },
  { name: "fuel", type: "object", role: "Categorical", notes: "Diesel, Petrol, CNG (reference), LPG." },
  { name: "seller_type", type: "object", role: "Categorical", notes: "Individual, Dealer (reference), Trustmark Dealer." },
  { name: "transmission", type: "object", role: "Categorical", notes: "Manual, Automatic (reference)." },
  { name: "owner", type: "object", role: "Categorical", notes: "First Owner (ref), Second, Third, Fourth & Above, Test Drive Car." },
  { name: "mileage", type: "float64 (cleaned)", role: "Predictor", notes: "Stripped ' kmpl'; CNG/LPG ' km/kg' coerced to NaN & median-imputed." },
  { name: "engine", type: "int64 (cleaned)", role: "Predictor", notes: "Engine displacement in CC (624–3,604)." },
  { name: "max_power", type: "float64 (cleaned)", role: "Predictor", notes: "Peak output in bhp (0–400); r = 0.69 with selling_price." },
  { name: "torque", type: "object", role: "Retained (unused)", notes: "Cleaned of nulls via mode; excluded from regression feature sets." },
  { name: "seats", type: "float64", role: "Predictor", notes: "Seating capacity (2–14 seats)." },
];

export const DESCRIPTIVE_STATS = [
  { metric: "Mean Selling Price", value: "₹5,17,271 (Approx. 5.17 Lakh)" },
  { metric: "Median Selling Price", value: "₹4,00,000 (4.00 Lakh)" },
  { metric: "Selling Price Std. Dev.", value: "₹5,19,767 (Right-skewed)" },
  { metric: "Strongest Linear Correlation", value: "max_power (r = 0.69)" },
  { metric: "Mean Mileage", value: "19.42 kmpl (median 19.16)" },
  { metric: "Mean Engine / Max Power", value: "1,425 CC / 87.32 bhp" },
];

export const EDA_FIGURES = [
  {
    id: "fig-01",
    src: "/figures/01_outlier_selling_price.png",
    cell: 22,
    title: "Outlier Detection in Selling Price",
    caption: "Boxplot across 6,926 cleaned vehicles highlighting upper-tail luxury listings; outliers were retained to preserve real market spread.",
  },
  {
    id: "fig-02",
    src: "/figures/02_outlier_km_driven.png",
    cell: 23,
    title: "Outlier Detection in Kilometers Driven",
    caption: "Odometer distribution showing extreme high-mileage outliers up to 2.36M km; retained in the cleaned dataset.",
  },
  {
    id: "fig-03",
    src: "/figures/03_outlier_max_power.png",
    cell: 24,
    title: "Outlier Detection in Maximum Power",
    caption: "Engine output spread up to 400 bhp, distinguishing mass-market hatchbacks from performance variants.",
  },
  {
    id: "fig-04",
    src: "/figures/04_selling_price_distribution.png",
    cell: 28,
    title: "Distribution of Vehicle Selling Prices",
    caption: "Positively skewed (right-skewed) histogram with KDE; mean (₹5.17L) exceeds median (₹4.00L).",
  },
  {
    id: "fig-05",
    src: "/figures/05_fuel_type_distribution.png",
    cell: 29,
    title: "Fuel Type Distribution",
    caption: "Diesel (3,755 / 54.2%) and Petrol (3,077 / 44.4%) dominate; CNG (56) and LPG (38) represent 1.4% combined.",
  },
  {
    id: "fig-06",
    src: "/figures/06_transmission_distribution.png",
    cell: 30,
    title: "Transmission Type Distribution",
    caption: "Manual transmissions account for 6,342 vehicles (91.6%) versus 584 Automatic vehicles (8.4%).",
  },
  {
    id: "fig-07",
    src: "/figures/07_correlation_heatmap.png",
    cell: 31,
    title: "Correlation Heatmap of Numerical Features",
    caption: "Pearson correlation matrix: max_power (0.69), engine, and year correlate positively with selling_price; km_driven correlates weakly negatively.",
  },
  {
    id: "fig-08",
    src: "/figures/08_selling_price_vs_max_power.png",
    cell: 32,
    title: "Selling Price vs Max Power",
    caption: "Scatter plot with OLS trendline confirming higher engine output aligns with higher resale valuation.",
  },
];

export const PROBABILITY_FIGURE = {
  id: "fig-09",
  src: "/figures/09_probability_analysis.png",
  cell: 41,
  title: "Probability Analysis of Vehicle Characteristics",
  caption: "Empirical probabilities computed over the 6,926 cleaned records.",
};

export const ACTUAL_VS_PREDICTED_FIGURE = {
  id: "fig-10",
  src: "/figures/10_actual_vs_predicted.png",
  cell: 61,
  title: "Actual vs Predicted Vehicle Selling Price (Model 8)",
  caption: "Held-out evaluation split (n = 1,386) comparing actual selling prices against Model 8 OLS predictions.",
};

export const EMPIRICAL_PROBABILITIES = [
  { label: "Manual Transmission", value: "91.57%", count: "6,342 / 6,926" },
  { label: "Individual Seller", value: "89.78%", count: "6,218 / 6,926" },
  { label: "First Owner", value: "61.25%", count: "4,242 / 6,926" },
  { label: "Diesel Fuel", value: "54.22%", count: "3,755 / 6,926" },
  { label: "Petrol Fuel", value: "44.43%", count: "3,077 / 6,926" },
];

export const STATISTICAL_INFERENCE = {
  confidenceInterval: {
    level: "95%",
    zValue: "1.96",
    mean: "₹5,17,271 (Approx. 5.17 Lakh)",
    lower: "₹5,05,029 (Approx. 5.05 Lakh)",
    upper: "₹5,29,512 (Approx. 5.30 Lakh)",
    note: "Estimated confidence interval for the dataset population mean selling price under the original notebook assumptions. It is NOT an individual vehicle prediction interval or a guaranteed price range.",
  },
  tTest: {
    hypothesizedMean: "₹5,00,000",
    tStatistic: "2.765",
    pValue: "0.0057",
    alpha: "0.05",
    conclusion: "Reject H₀ at the 5% significance level (p = 0.0057 < 0.05): sample mean selling price differs significantly from ₹5,00,000 within this dataset.",
  },
};

export const REGRESSION_EXPERIMENTS = [
  {
    model: "Model 8 (Full Model + Brand + Vehicle Model)",
    features: 1383,
    mae: "₹87,969",
    mse: "42,981,525,730",
    rmse: "₹2,07,320",
    r2: 0.804,
    selected: true,
  },
  {
    model: "Model 6 (Categorical Features Added)",
    features: 10,
    mae: "₹1,71,915",
    mse: "95,881,721,738",
    rmse: "₹3,09,648",
    r2: 0.563,
    selected: false,
  },
  {
    model: "Model 3 (Engine + Max Power + Year)",
    features: 3,
    mae: "₹1,76,112",
    mse: "96,124,843,597",
    rmse: "₹3,10,040",
    r2: 0.562,
    selected: false,
  },
  {
    model: "Model 7 (Seller and Owner Added)",
    features: 16,
    mae: "₹1,71,757",
    mse: "99,337,520,826",
    rmse: "₹3,15,179",
    r2: 0.547,
    selected: false,
  },
  {
    model: "Model 5 (Numerical + Mileage + Seats)",
    features: 6,
    mae: "₹1,76,972",
    mse: "99,524,065,932",
    rmse: "₹3,15,474",
    r2: 0.546,
    selected: false,
  },
  {
    model: "Model 4 (Top Numerical Features)",
    features: 4,
    mae: "₹1,78,530",
    mse: "99,806,903,703",
    rmse: "₹3,15,922",
    r2: 0.545,
    selected: false,
  },
  {
    model: "Model 1 (Max Power)",
    features: 1,
    mae: "₹2,16,892",
    mse: "123,589,545,964",
    rmse: "₹3,51,553",
    r2: 0.436,
    selected: false,
  },
  {
    model: "Model 2 (Engine + Max Power)",
    features: 2,
    mae: "₹2,16,994",
    mse: "123,917,179,591",
    rmse: "₹3,52,019",
    r2: 0.435,
    selected: false,
  },
];

export const EXAMPLE_PROFILES = [
  {
    id: "maruti-swift-dzire",
    label: "Maruti Swift Dzire VDI — 2014",
    summary: "Diesel · Manual · 1,45,500 km",
    payload: {
      brand: "Maruti",
      car_model: "Swift_Dzire_VDI",
      year: 2014,
      km_driven: 145500,
      engine: 1248,
      max_power: 74.0,
      mileage: 23.4,
      seats: 5,
      fuel: "Diesel",
      transmission: "Manual",
      seller_type: "Individual",
      owner: "First Owner",
    },
  },
  {
    id: "hyundai-i20-sportz",
    label: "Hyundai i20 Sportz — 2018",
    summary: "Petrol · Manual · 35,000 km",
    payload: {
      brand: "Hyundai",
      car_model: "i20_Sportz_1.2",
      year: 2018,
      km_driven: 35000,
      engine: 1197,
      max_power: 81.86,
      mileage: 18.6,
      seats: 5,
      fuel: "Petrol",
      transmission: "Manual",
      seller_type: "Dealer",
      owner: "First Owner",
    },
  },
  {
    id: "honda-city-ivtec",
    label: "Honda City i-VTEC VX — 2016",
    summary: "Petrol · Manual · 55,000 km",
    payload: {
      brand: "Honda",
      car_model: "City_i_VTEC",
      year: 2016,
      km_driven: 55000,
      engine: 1497,
      max_power: 117.3,
      mileage: 17.4,
      seats: 5,
      fuel: "Petrol",
      transmission: "Manual",
      seller_type: "Individual",
      owner: "First Owner",
    },
  },
];
