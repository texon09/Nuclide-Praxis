export const TRACERS = {
  "tc99m-dtpa": {
    name: "⁹⁹ᵐTc-DTPA",
    halfLifeMin: 6.0058 * 60,
    supported: "full",
    decay: true,
    method:
      "Slope-intercept + Brøchner-Mortensen correction (1972 adult / 1974 paediatric)",
    reference: "Fleming JS et al. Nucl Med Commun. 2004;25(8):759–769.",
    note: "Cross-tracer validated against ⁵¹Cr-EDTA (Fleming et al. 1991). Same-day counting requires decay correction; high activities may need a 24 h wait before counting to avoid dead-time error.",
  },
  "cr51-edta": {
    name: "⁵¹Cr-EDTA",
    halfLifeMin: 27.7025 * 24 * 60,
    supported: "full",
    decay: true,
    method:
      "Slope-intercept + Brøchner-Mortensen correction (1972 adult / 1974 paediatric)",
    reference: "Fleming JS et al. Nucl Med Commun. 2004;25(8):759–769.",
    note: "Long half-life makes decay correction over a same-day protocol small in magnitude, but it is still applied here for consistency. Counting may be delayed up to 48 h.",
  },
  "i125-iothalamate": {
    name: "¹²⁵I-Iothalamate",
    halfLifeMin: 59.49 * 24 * 60,
    supported: "unverified",
    decay: true,
    method:
      "Not independently verified for this 2 h/4 h Brøchner-Mortensen protocol",
    reference: "Not verified to citation-grade confidence in this build",
    note: "Iothalamate clearance methodology has its own separate validation history (chiefly US nephrology literature) that was not confirmed to overlap with the BNMS DTPA/EDTA work used here. The calculator will still run the same slope-intercept + BM arithmetic if you proceed, but treat the corrected GFR as unvalidated for this tracer until you confirm the correction against a tracer-specific source.",
  },
  other: {
    name: "Other / custom tracer",
    halfLifeMin: null,
    supported: "unknown",
    decay: true,
    method: "No validated correction shipped for a custom tracer",
    reference: "—",
    note: "Enter the physical half-life below. No literature-verified Brøchner-Mortensen coefficient set exists in this tool for an unnamed tracer — the uncorrected slope-intercept clearance will be shown, but the BM-corrected value should not be trusted without confirming the correction is valid for this tracer.",
  },
};

/* ---------- Calculation method knowledge base ---------- */
export const METHODS = {
  twopoint: {
    label: "Two-point slope-intercept + Brøchner-Mortensen",
    short: "Two-point (BNMS primary method)",
    reference: "Fleming JS et al. Nucl Med Commun. 2004;25(8):759–769.",
    note: "The primary, most extensively validated method in this tool. Uses two plasma samples (nominally 2 h and 4 h) to fit an exponential clearance curve, with the Brøchner-Mortensen correction for the early distribution-phase AUC that a two-point fit misses.",
  },
  "single-fleming": {
    label: "Single-sample — Fleming et al. 2005",
    short: "Single-sample (Fleming 2005, GFR ≳25)",
    reference:
      "Fleming JS, Persaud L, Zivanovic MA. A general equation for estimating glomerular filtration rate from a single plasma sample. Nucl Med Commun. 2005;26(8):743–748.",
    note: "A single plasma sample at 2, 3, 4 or 6 h post-injection, converted to an apparent volume of distribution and fed through a validated regression equation. Intended for GFR roughly ≥25 mL/min/1.73m² — for lower (impaired) renal function, the guideline instead recommends the Gref & Karp 24 h method. Carries a larger error margin than the two-point method (see the note on this step) and was derived and validated for ⁹⁹ᵐTc-DTPA and ⁵¹Cr-EDTA.",
  },
  "single-grefkarp": {
    label: "Single-sample — Gref & Karp 2009 (24 h, reduced renal function)",
    short: "Single-sample (Gref & Karp 2009, 24 h)",
    reference:
      "Gref M, Karp K. Single-sample 99mTc-diethylenetriamine penta-acetate plasma clearance in advanced renal failure. Nucl Med Commun. 2009;30(3):202–205.",
    note: "A single plasma sample at ~24 h post-injection, intended specifically for advanced/reduced renal function (GFR below ~25 mL/min/1.73m²) where a same-day sample has too little tracer clearance to fit reliably. Derived and validated for ⁹⁹ᵐTc-DTPA specifically — its applicability to ⁵¹Cr-EDTA or other tracers was not independently confirmed in building this tool, so treat that combination as unverified.",
  },
};
/** BNMS 2018 guideline (Burniston, approved by British Nuclear Medicine Society)
 * states Monte Carlo modelling of these single-sample equations gives an
 * average error of about 4% in the calculated clearance versus the reference
 * slope-intercept method, against a background of roughly 10% test–retest
 * repeatability generally reported for GFR measurement by any method. */
export const SINGLE_SAMPLE_ERROR_NOTE =
  "Single-sample methods carry a larger, method-specific error than the two-point slope-intercept method used elsewhere in this tool. The guideline source for these equations (BNMS 2018 update) models an average ~4% error via Monte Carlo simulation against slope-intercept GFR, on top of the ~10% test–retest repeatability generally reported for GFR measurement by any method. Confirm this trade-off is acceptable for the clinical question being asked before relying on a single-sample result.";
