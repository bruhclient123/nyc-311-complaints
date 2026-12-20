"""
Turn the raw API aggregates in data/raw/ into the tidy file that both the
Altair notebook and the D3/Observable animation read:

    data/complaints_monthly.csv
        month       YYYY-MM (Jan 2023 - Oct 2026, 46 months)
        area        Citywide, Bronx, Brooklyn, Manhattan, Queens, Staten Island
        complaint   readable complaint label (15 types)
        agency      agency that handles it (bar color)
        count       311 requests that month
        count_adj   same, minus the single Bronx building's residential-noise
                    reports (equal to count for every other complaint type)

Usage:
    python prep/build_dataset.py
"""

from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "complaints_monthly.csv"

LABELS = {
    "Illegal Parking": ("Illegal Parking", "NYPD"),
    "Noise - Residential": ("Residential Noise", "NYPD"),
    "HEAT/HOT WATER": ("Heat / Hot Water", "HPD"),
    "Blocked Driveway": ("Blocked Driveway", "NYPD"),
    "Noise - Street/Sidewalk": ("Street Noise", "NYPD"),
    "UNSANITARY CONDITION": ("Unsanitary Condition", "HPD"),
    "Street Condition": ("Street Condition", "DOT"),
    "PLUMBING": ("Plumbing", "HPD"),
    "Abandoned Vehicle": ("Abandoned Vehicle", "NYPD"),
    "Noise - Commercial": ("Commercial Noise", "NYPD"),
    "Water System": ("Water System", "DEP"),
    "Water Maintenance": ("Water System", "DEP"),  # renamed by DEP in 2026
    "PAINT/PLASTER": ("Paint / Plaster", "HPD"),
    "Dirty Condition": ("Dirty Condition", "DSNY"),
    "Noise": ("Noise (DEP)", "DEP"),
    "Noise - Vehicle": ("Vehicle Noise", "NYPD"),
}
AREAS = {
    "bronx": "Bronx",
    "brooklyn": "Brooklyn",
    "manhattan": "Manhattan",
    "queens": "Queens",
    "staten_island": "Staten Island",
    "total": "Citywide",
}


def main() -> None:
    raw = pd.concat([
        pd.read_csv(RAW / "top15_by_month_borough.csv"),
        pd.read_csv(RAW / "water_maintenance_by_month_borough.csv"),
    ])
    raw["complaint"] = raw["complaint_type"].map(lambda t: LABELS[t][0])
    raw["agency"] = raw["complaint_type"].map(lambda t: LABELS[t][1])
    raw["month"] = (
        raw["year"].astype(str) + "-" + raw["month"].astype(str).str.zfill(2)
    )

    # Merge renamed categories, then reshape boroughs into rows.
    wide = raw.groupby(["month", "complaint", "agency"], as_index=False)[list(AREAS)].sum()
    tidy = wide.melt(
        id_vars=["month", "complaint", "agency"], var_name="area", value_name="count"
    )
    tidy["area"] = tidy["area"].map(AREAS)

    # Fill months with no reports (keeps every bar present in every frame).
    months = pd.period_range("2023-01", "2026-10", freq="M").strftime("%Y-%m")
    grid = pd.MultiIndex.from_product(
        [months, sorted(tidy["complaint"].unique()), list(AREAS.values())],
        names=["month", "complaint", "area"],
    ).to_frame(index=False)
    agency = tidy.drop_duplicates("complaint").set_index("complaint")["agency"]
    tidy = grid.merge(tidy.drop(columns="agency"), how="left").fillna({"count": 0})
    tidy["agency"] = tidy["complaint"].map(agency)
    tidy["count"] = tidy["count"].astype(int)

    # Adjusted series: remove the single building's residential-noise reports.
    sb = pd.read_csv(RAW / "single_building_noise_by_month.csv")
    sb["month"] = sb["year"].astype(str) + "-" + sb["month"].astype(str).str.zfill(2)
    sb = sb.set_index("month")["count"]
    hit = (tidy["complaint"] == "Residential Noise") & tidy["area"].isin(["Bronx", "Citywide"])
    tidy["count_adj"] = tidy["count"]
    tidy.loc[hit, "count_adj"] = tidy.loc[hit, "count"] - tidy.loc[hit, "month"].map(sb).fillna(0).astype(int)

    tidy = tidy[["month", "area", "complaint", "agency", "count", "count_adj"]]
    tidy = tidy.sort_values(["month", "area", "count"], ascending=[True, True, False])
    tidy.to_csv(OUT, index=False)
    print(f"Wrote {len(tidy):,} rows to {OUT}")


if __name__ == "__main__":
    main()
