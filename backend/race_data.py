"""
F1 AI Analytics Platform — Race Data Service
============================================
Reads existing CSV data and serves analytics endpoints.
Uses the pre-collected raw_race_data.csv (no live downloads).
"""

import pandas as pd
import numpy as np
from pathlib import Path
from functools import lru_cache
import re
import warnings

warnings.filterwarnings('ignore')

# ─── Paths ───────────────────────────────────────────────────────────────────

DATA_DIR = Path(__file__).parent.parent / "ml" / "data"
RAW_DATA_FILE = DATA_DIR / "raw_race_data.csv"

# ─── Track Name Mapping ───────────────────────────────────────────────────────

def track_to_slug(track_name: str) -> str:
    """Convert full track name to URL-safe slug."""
    return re.sub(r'[^a-z0-9]+', '-', track_name.lower()).strip('-')

def slug_to_track(df: pd.DataFrame, slug: str) -> pd.DataFrame:
    """Filter dataframe by track slug."""
    slug_lower = slug.lower().replace('-', ' ')
    # Try exact match first, then partial
    mask = df['Track'].str.lower().str.replace(r'[^a-z0-9 ]', '', regex=True).str.contains(
        slug_lower.replace('-', ''), na=False
    )
    result = df[mask]
    if result.empty:
        # Fallback: match any word from slug
        words = [w for w in slug.split('-') if len(w) > 3]
        for word in words:
            mask2 = df['Track'].str.lower().str.contains(word, na=False)
            result = df[mask2]
            if not result.empty:
                break
    return result

# ─── Data Loading ─────────────────────────────────────────────────────────────

@lru_cache(maxsize=1)
def load_race_data() -> pd.DataFrame:
    """Load and cache the raw race data CSV."""
    if not RAW_DATA_FILE.exists():
        raise FileNotFoundError(f"Race data not found at {RAW_DATA_FILE}")
    
    df = pd.read_csv(RAW_DATA_FILE, low_memory=False)
    
    # Ensure numeric columns
    numeric_cols = ['LapNumber', 'Position', 'LapTime_sec', 'TyreLife',
                    'GapToCarAhead', 'SpeedST', 'SpeedI1', 'SpeedI2', 'SpeedFL',
                    'Sector1Time_sec', 'Sector2Time_sec', 'Sector3Time_sec',
                    'Overtake', 'TireAgeDiff', 'SpeedDiffToAhead', 'Year']
    for col in numeric_cols:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors='coerce')
    
    # Fill critical NaNs
    if 'Position' in df.columns:
        df['Position'] = df['Position'].fillna(20)
    if 'GapToCarAhead' in df.columns:
        df['GapToCarAhead'] = df['GapToCarAhead'].fillna(0).clip(-30, 30)
    if 'Overtake' in df.columns:
        df['Overtake'] = df['Overtake'].fillna(0).astype(int)
    if 'Year' in df.columns:
        df['Year'] = df['Year'].astype(int)
    
    return df


# ─── Endpoints Data Functions ─────────────────────────────────────────────────

def get_available_races() -> list:
    """Return list of all available races from the CSV."""
    df = load_race_data()
    
    races = []
    for (year, track), group in df.groupby(['Year', 'Track'], sort=True):
        drivers = sorted(group['Driver'].unique().tolist())
        total_laps = int(group['LapNumber'].max())
        races.append({
            'year': int(year),
            'track': str(track),
            'slug': track_to_slug(str(track)),
            'total_laps': total_laps,
            'drivers': drivers,
            'driver_count': len(drivers)
        })
    
    return races


def get_race_laps(year: int, slug: str) -> list | None:
    """Return per-lap data for a specific race."""
    df = load_race_data()
    year_df = df[df['Year'] == year]
    race_df = slug_to_track(year_df, slug)
    
    if race_df.empty:
        return None
    
    # Select columns for the replay/analysis
    wanted_cols = [
        'Driver', 'LapNumber', 'Position', 'LapTime_sec',
        'Compound', 'TyreLife', 'GapToCarAhead', 'SpeedST',
        'Sector1Time_sec', 'Sector2Time_sec', 'Sector3Time_sec',
        'SpeedI1', 'SpeedI2', 'SpeedFL', 'Overtake',
        'TireAgeDiff', 'SpeedDiffToAhead'
    ]
    available = [c for c in wanted_cols if c in race_df.columns]
    result = race_df[available].copy()
    
    # Clean up
    result = result.fillna({
        'GapToCarAhead': 0, 'LapTime_sec': 0, 'TyreLife': 0,
        'Compound': 'UNKNOWN', 'SpeedST': 0
    })
    result['LapNumber'] = result['LapNumber'].astype(int)
    result['Position'] = result['Position'].astype(int)
    
    # Sort
    result = result.sort_values(['LapNumber', 'Position'])
    
    # Replace NaN with None for JSON compliance
    result = result.replace({np.nan: None})
    
    return result.to_dict('records')


def get_race_summary(year: int, slug: str) -> dict | None:
    """Generate a race summary with key statistics."""
    df = load_race_data()
    year_df = df[df['Year'] == year]
    race_df = slug_to_track(year_df, slug)
    
    if race_df.empty:
        return None
    
    track_name = race_df['Track'].iloc[0]
    total_laps = int(race_df['LapNumber'].max())
    
    # Winner (P1 on last lap)
    last_lap_df = race_df[race_df['LapNumber'] == total_laps]
    winner_row = last_lap_df[last_lap_df['Position'] == 1]
    winner = str(winner_row['Driver'].values[0]) if not winner_row.empty else 'N/A'
    
    # Final standings
    final_standings = (
        last_lap_df.sort_values('Position')[['Driver', 'Position']]
        .head(10)
        .to_dict('records')
    )
    
    # Fastest lap (filter unrealistic times)
    valid_laps = race_df[(race_df['LapTime_sec'] > 60) & (race_df['LapTime_sec'] < 200)]
    if not valid_laps.empty:
        fl_idx = valid_laps['LapTime_sec'].idxmin()
        fl_row = valid_laps.loc[fl_idx]
        fastest_driver = str(fl_row['Driver'])
        fastest_time = round(float(fl_row['LapTime_sec']), 3)
        fastest_lap_num = int(fl_row['LapNumber'])
    else:
        fastest_driver, fastest_time, fastest_lap_num = 'N/A', 0.0, 0
    
    # Overtakes
    total_overtakes = int(race_df.get('Overtake', pd.Series([0])).sum()) if 'Overtake' in race_df.columns else 0
    
    overtakes_by_driver = {}
    if 'Overtake' in race_df.columns:
        ov = race_df.groupby('Driver')['Overtake'].sum().sort_values(ascending=False)
        overtakes_by_driver = {str(k): int(v) for k, v in ov.items() if v > 0}
    
    most_overtakes_driver = list(overtakes_by_driver.keys())[0] if overtakes_by_driver else 'N/A'
    most_overtakes_count = list(overtakes_by_driver.values())[0] if overtakes_by_driver else 0
    
    # Pit stops
    pit_stops_per_driver = {}
    if 'PitInTime' in race_df.columns:
        pit_df = race_df.dropna(subset=['PitInTime'])
        if not pit_df.empty:
            pits = pit_df.groupby('Driver').size()
            pit_stops_per_driver = {str(k): int(v) for k, v in pits.items()}
    
    # Lap time progression per driver (for line chart)
    lap_times_per_driver = {}
    for driver, grp in race_df.groupby('Driver'):
        valid = grp[(grp['LapTime_sec'] > 60) & (grp['LapTime_sec'] < 200)]
        if not valid.empty:
            lap_times_per_driver[str(driver)] = valid[['LapNumber', 'LapTime_sec']].to_dict('records')
    
    # Tyre stints per driver
    tyre_stints = {}
    for driver, grp in race_df.groupby('Driver'):
        if 'Compound' in grp.columns:
            grp_sorted = grp.sort_values('LapNumber')
            stints = []
            current_compound = None
            stint_start = None
            for _, row in grp_sorted.iterrows():
                compound = str(row.get('Compound', 'UNKNOWN'))
                lap = int(row['LapNumber'])
                if compound != current_compound:
                    if current_compound is not None:
                        stints.append({
                            'compound': current_compound,
                            'start_lap': stint_start,
                            'end_lap': lap - 1,
                            'laps': lap - stint_start
                        })
                    current_compound = compound
                    stint_start = lap
            if current_compound is not None:
                stints.append({
                    'compound': current_compound,
                    'start_lap': stint_start,
                    'end_lap': total_laps,
                    'laps': total_laps - stint_start + 1
                })
            tyre_stints[str(driver)] = stints
    
    # Overtake timeline (which lap, which driver)
    overtake_timeline = []
    if 'Overtake' in race_df.columns:
        ov_laps = race_df[race_df['Overtake'] == 1][['Driver', 'LapNumber', 'Position']].copy()
        overtake_timeline = ov_laps.sort_values('LapNumber').replace({np.nan: None}).to_dict('records')
    
    return {
        'track': track_name,
        'year': year,
        'total_laps': total_laps,
        'winner': winner,
        'final_standings': final_standings,
        'fastest_driver': fastest_driver,
        'fastest_time': fastest_time,
        'fastest_lap': fastest_lap_num,
        'total_overtakes': total_overtakes,
        'most_overtakes_driver': most_overtakes_driver,
        'most_overtakes_count': most_overtakes_count,
        'overtakes_by_driver': overtakes_by_driver,
        'pit_stops_per_driver': pit_stops_per_driver,
        'lap_times_per_driver': lap_times_per_driver,
        'tyre_stints': tyre_stints,
        'overtake_timeline': overtake_timeline,
    }


def get_drivers_battle(year: int, slug: str, driver_a: str, driver_b: str) -> dict | None:
    """Get head-to-head gap progression between two drivers."""
    df = load_race_data()
    year_df = df[df['Year'] == year]
    race_df = slug_to_track(year_df, slug)
    
    if race_df.empty:
        return None
    
    da = race_df[race_df['Driver'] == driver_a.upper()][['LapNumber', 'Position', 'LapTime_sec']].copy()
    db = race_df[race_df['Driver'] == driver_b.upper()][['LapNumber', 'Position', 'LapTime_sec']].copy()
    
    if da.empty or db.empty:
        return None
    
    merged = da.merge(db, on='LapNumber', suffixes=('_a', '_b'))
    merged['gap_sec'] = merged['LapTime_sec_a'] - merged['LapTime_sec_b']
    merged['pos_a'] = merged['Position_a'].astype(int)
    merged['pos_b'] = merged['Position_b'].astype(int)
    
    merged = merged.replace({np.nan: None})
    
    laps = []
    for _, row in merged.iterrows():
        # gap_sec might be None if LapTime_sec is None
        gap = round(float(row['gap_sec']), 3) if row['gap_sec'] is not None else 0.0
        laps.append({
            'lap': int(row['LapNumber']),
            'gap': gap,
            'pos_a': int(row['pos_a']),
            'pos_b': int(row['pos_b']),
        })
    
    return {
        'driver_a': driver_a.upper(),
        'driver_b': driver_b.upper(),
        'laps': laps
    }
