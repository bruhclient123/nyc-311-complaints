"""
Download aggregated NYC 311 counts from NYC Open Data (Socrata API).

Dataset: 311 Service Requests from 2010 to Present (erm2-nwe9)
https://data.cityofnewyork.us/Social-Services/311-Service-Requests-from-2010-to-Present/erm2-nwe9

All grouping and counting happens on the server, so nothing larger than a
few hundred KB is ever downloaded. Output goes to data/raw/.

Usage:
    python prep/fetch_311.py
"""

from pathlib import Path

import pandas as pd
import requests

API = "https://data.cityofnewyork.us/resource/erm2-nwe9.json"
START = "2023-01-01T00:00:00"
END = "2026-10-31T23:59:59"  # last complete month in the data
RAW = Path(__file__).resolve().parents[1] / "data" / "raw"

# Sum one borough's rows inside a single grouped query.
BOROUGHS = {
    "bronx": "BRONX",
    "brooklyn": "BROOKLYN",
    "manhattan": "MANHATTAN",
    "queens": "QUEENS",
    "staten_island": "STATEN ISLAND",
}
BOROUGH_SUMS = ",".join(
    f"sum(case(borough='{name}',1,true,0)) as {col}" for col, name in BOROUGHS.items()
)


def soql(params: dict) -> pd.DataFrame:
    """Run one SoQL query and return the rows as a DataFrame."""
    params = {**params, "$limit": 50000}
    resp = requests.get(API, params=params, timeout=120)
    resp.raise_for_status()
    return pd.DataFrame(resp.json())


def top_types(n: int = 20) -> pd.DataFrame:
    """Step 1: the most common complaint types over the whole period."""
    df = soql({
        "$select": "complaint_type, agency, count(*) as n",
        "$where": f"created_date between '{START}' and '{END}'",
        "$group": "complaint_type, agency",
        "$order": "n DESC",
    })
    return df.head(n)


def monthly_by_borough(types: list[str]) -> pd.DataFrame:
    """Step 2: month x complaint type, with one column per borough."""
    quoted = ",".join("'" + t.replace("'", "''") + "'" for t in types)
    return soql({
        "$select": (
            "date_extract_y(created_date) as year, "
            "date_extract_m(created_date) as month, "
            f"complaint_type, {BOROUGH_SUMS}, count(*) as total"
        ),
        "$where": f"created_date between '{START}' and '{END}' and complaint_type in({quoted})",
        "$group": "year, month, complaint_type",
        "$order": "year, month, complaint_type",
    })


def single_building_noise() -> pd.DataFrame:
    """Step 3: monthly residential-noise reports from the one Bronx building
    that produced an outsized share of them (found by grouping on
    incident_address). Used only to build an 'adjusted' series."""
    return soql({
        "$select": "date_extract_y(created_date) as year, date_extract_m(created_date) as month, count(*) as count",
        "$where": (
            f"created_date between '{START}' and '{END}' "
            "and complaint_type='Noise - Residential' and borough='BRONX' "
            "and incident_address in('655 EAST  230 STREET','661 EAST  230 STREET')"
        ),
        "$group": "year, month",
        "$order": "year, month",
    })


def main() -> None:
    RAW.mkdir(parents=True, exist_ok=True)

    tops = top_types()
    tops.to_csv(RAW / "top_types_2023_2026.csv", index=False)
    top15 = tops["complaint_type"].head(15).tolist()
    print("Top 15:", top15)

    monthly_by_borough(top15).to_csv(RAW / "top15_by_month_borough.csv", index=False)

    # DEP renamed "Water System" to "Water Maintenance" in mid-2026.
    monthly_by_borough(["Water Maintenance"]).to_csv(
        RAW / "water_maintenance_by_month_borough.csv", index=False
    )

    single_building_noise().to_csv(RAW / "single_building_noise_by_month.csv", index=False)
    print("Saved raw aggregates to", RAW)


if __name__ == "__main__":
    main()
