"""
F1 Overtake Dataset - Data Collection Script
=============================================
Uses FastF1 to download race data from 2019-2025 seasons
and detect overtakes by tracking position changes between laps.

Output: raw_race_data.csv with per-lap driver data including
positions, tire info, and whether an overtake occurred.
"""

import sys
import time
import fastf1
import pandas as pd
import numpy as np
import os
import requests
import warnings
from tqdm import tqdm
from pathlib import Path

warnings.filterwarnings('ignore')

# Force UTF-8 output on Windows to handle tqdm/fastf1 unicode
if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

# ─── Configuration ───────────────────────────────────────────────────────────

# Cache directory for FastF1 data downloads
CACHE_DIR = Path(__file__).parent / "cache"
CACHE_DIR.mkdir(exist_ok=True)
fastf1.Cache.enable_cache(str(CACHE_DIR))

# Output directory
DATA_DIR = Path(__file__).parent / "data"
DATA_DIR.mkdir(exist_ok=True)

# Seasons to collect
SEASONS = [2026]

# OpenF1 API base URL
OPENF1_BASE = "https://api.openf1.org/v1"


# ─── OpenF1 Fallback ─────────────────────────────────────────────────────────

def _openf1_get_session_key(year, event_name):
    """Find the OpenF1 session key for a race by matching event name."""
    r = requests.get(f"{OPENF1_BASE}/sessions", params={
        "year": year, "session_name": "Race"
    }, timeout=15)
    if r.status_code != 200:
        return None
    sessions = r.json()
    if not isinstance(sessions, list):
        return None

    # Try to match by meeting name, circuit name, or country
    name_lower = event_name.lower()
    name_words = [w for w in name_lower.split() if len(w) > 3 and w not in ('grand', 'prix')]

    for s in sessions:
        meeting = (s.get("meeting_name") or "").lower()
        circuit = (s.get("circuit_short_name") or "").lower()
        country = (s.get("country_name") or "").lower()
        location = (s.get("location") or "").lower()

        # Check all fields for bidirectional substring match
        for field in [circuit, country, location, meeting]:
            if not field:
                continue
            # "hungary" in "hungarian grand prix" won't match,
            # but "hungar" is common root — check if either contains the other
            # or if any significant word from the event name starts with the field root
            if field in name_lower or name_lower in field:
                return s["session_key"]
            # Word-level matching: "hungarian" starts with "hungar", so does "hungaroring"
            field_root = field[:5] if len(field) >= 5 else field
            if any(w.startswith(field_root) or field.startswith(w[:5] if len(w) >= 5 else w)
                   for w in name_words):
                return s["session_key"]

    return None


def fetch_race_from_openf1(year, event_name):
    """
    Fallback: fetch race data from the OpenF1 API when FastF1 fails.
    Returns a DataFrame in the same format as extract_race_data().
    """
    session_key = _openf1_get_session_key(year, event_name)
    if not session_key:
        print(f"    [OpenF1] Could not find session for {event_name} {year}")
        return pd.DataFrame()

    print(f"    [OpenF1] Found session key {session_key}, fetching laps...")

    # Fetch all laps
    r = requests.get(f"{OPENF1_BASE}/laps", params={"session_key": session_key}, timeout=30)
    if r.status_code != 200:
        print(f"    [OpenF1] Failed to fetch laps: HTTP {r.status_code}")
        return pd.DataFrame()
    all_laps = r.json()
    if not isinstance(all_laps, list) or not all_laps:
        print(f"    [OpenF1] No lap data returned")
        return pd.DataFrame()

    print(f"    [OpenF1] Got {len(all_laps)} lap entries")

    # Fetch driver info
    r_drv = requests.get(f"{OPENF1_BASE}/drivers", params={"session_key": session_key}, timeout=15)
    driver_map = {}
    if r_drv.status_code == 200:
        drivers = r_drv.json()
        if isinstance(drivers, list):
            for d in drivers:
                num = d.get("driver_number")
                abbr = d.get("name_acronym", str(num))
                driver_map[num] = abbr

    # Fetch position data from OpenF1 /position endpoint
    # (the /laps endpoint returns null positions)
    position_lookup = {}  # (driver_number, lap_number) -> position
    try:
        r_pos = requests.get(f"{OPENF1_BASE}/position", params={"session_key": session_key}, timeout=30)
        if r_pos.status_code == 200:
            positions = r_pos.json()
            if isinstance(positions, list):
                # Position entries have driver_number, position, and date
                # Group by driver and assign to laps based on timing
                # Build a lookup: keep the LAST position entry per driver per approximate lap
                for p in positions:
                    drv = p.get("driver_number")
                    pos = p.get("position")
                    if drv is not None and pos is not None:
                        # We'll store all positions per driver, then match to laps
                        if drv not in position_lookup:
                            position_lookup[drv] = []
                        position_lookup[drv].append({
                            "position": pos,
                            "date": p.get("date", "")
                        })
                print(f"    [OpenF1] Got position data for {len(position_lookup)} drivers")
    except Exception as e:
        print(f"    [OpenF1] Position fetch failed: {e}")

    # Build DataFrame
    rows = []
    for lap in all_laps:
        driver_num = lap.get("driver_number")
        lap_num = lap.get("lap_number")

        # Try to get position from position lookup
        pos = lap.get("position")  # Usually None from /laps
        if pos is None and driver_num in position_lookup:
            # Use the position entries — find the one closest to this lap
            # The position list is chronological; approximate by index
            pos_list = position_lookup[driver_num]
            if pos_list:
                # Rough mapping: distribute position entries across laps
                total_laps_approx = max(l.get("lap_number", 1) for l in all_laps if l.get("driver_number") == driver_num)
                if total_laps_approx > 0 and lap_num is not None:
                    idx = min(int((lap_num / total_laps_approx) * len(pos_list)), len(pos_list) - 1)
                    pos = pos_list[idx]["position"]

        rows.append({
            "Driver": driver_map.get(driver_num, str(driver_num)),
            "DriverNumber": driver_num,
            "LapNumber": lap_num,
            "LapTime_sec": lap.get("lap_duration"),
            "Position": pos,
            "Sector1Time_sec": lap.get("duration_sector_1"),
            "Sector2Time_sec": lap.get("duration_sector_2"),
            "Sector3Time_sec": lap.get("duration_sector_3"),
            "SpeedI1": lap.get("st_speed"),
            "SpeedI2": None,
            "SpeedFL": None,
            "SpeedST": lap.get("st_speed"),
            "Compound": None,
            "TyreLife": None,
            "PitInTime": np.nan,
            "PitOutTime": np.nan,
            "Year": year,
            "Track": event_name,
        })

    df = pd.DataFrame(rows)
    if df.empty:
        return df

    # ── Ensure numeric types (convert None → NaN) ──────────────────────
    numeric_cols = ["LapNumber", "Position", "LapTime_sec", "TyreLife",
                    "Sector1Time_sec", "Sector2Time_sec", "Sector3Time_sec",
                    "SpeedI1", "SpeedI2", "SpeedFL", "SpeedST"]
    for col in numeric_cols:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")

    # If positions are still all NaN, compute from cumulative lap times
    if df["Position"].isna().all():
        print("    [OpenF1] No position data available, computing from lap times...")
        for lap_num in df["LapNumber"].dropna().unique():
            lap_mask = df["LapNumber"] == lap_num
            lap_df = df.loc[lap_mask].copy()
            # Rank by cumulative lap time
            valid = lap_df["LapTime_sec"].notna()
            if valid.any():
                df.loc[lap_mask & valid, "Position"] = lap_df.loc[valid, "LapTime_sec"].rank(method="first")

    # Fill remaining NaN positions with 20 (back of grid)
    df["Position"] = df["Position"].fillna(20).astype(int)
    df["LapNumber"] = df["LapNumber"].fillna(0).astype(int)

    # Try to get stint/tyre info from OpenF1
    try:
        r_stints = requests.get(f"{OPENF1_BASE}/stints", params={"session_key": session_key}, timeout=15)
        if r_stints.status_code == 200:
            stints = r_stints.json()
            if isinstance(stints, list) and stints:
                for stint in stints:
                    driver_num = stint.get("driver_number")
                    compound = stint.get("compound", "UNKNOWN")
                    lap_start = stint.get("lap_start", 0)
                    lap_end = stint.get("lap_end", 9999)
                    tyre_age_start = stint.get("tyre_age_at_start", 0)

                    mask = (
                        (df["DriverNumber"] == driver_num) &
                        (df["LapNumber"] >= lap_start) &
                        (df["LapNumber"] <= lap_end)
                    )
                    df.loc[mask, "Compound"] = (compound or "UNKNOWN").upper()
                    for idx in df.loc[mask].index:
                        lap_in_stint = df.loc[idx, "LapNumber"] - lap_start
                        df.loc[idx, "TyreLife"] = tyre_age_start + lap_in_stint
                print(f"    [OpenF1] Applied tyre stint data")
    except Exception as e:
        print(f"    [OpenF1] Stint fetch failed: {e}")

    df["Compound"] = df["Compound"].fillna("UNKNOWN")
    df["TotalLaps"] = int(df["LapNumber"].max())

    # Detect overtakes
    df = df.sort_values(["Driver", "LapNumber"]).copy()
    df["PrevPosition"] = df.groupby("Driver")["Position"].shift(1)
    df["PositionChange"] = df["Position"] - df["PrevPosition"]
    df["Overtake"] = 0
    ov_mask = (df["PositionChange"] < 0) & (df["LapNumber"] > 1)
    df.loc[ov_mask, "Overtake"] = 1

    print(f"    [OpenF1] Built DataFrame: {len(df)} rows, {int(df['Overtake'].sum())} overtakes")
    return df


def get_race_schedule(year):
    """
    Get list of race events for a given season.
    Filters out testing sessions - only actual race weekends.
    Includes rate limit retry logic.
    """
    max_retries = 5
    for attempt in range(max_retries):
        try:
            schedule = fastf1.get_event_schedule(year)
            # Filter to only conventional races (no sprint shootouts, testing)
            races = schedule[schedule['EventFormat'].isin(['conventional', 'sprint_shootout', 'sprint_qualifying', 'sprint'])]
            return races
        except Exception as e:
            err_msg = str(e)
            if '500 calls/h' in err_msg or 'RateLimitExceeded' in err_msg:
                wait_time = 60 * (attempt + 1)
                print(f"  [RATE LIMIT] Waiting {wait_time}s to fetch {year} schedule (Attempt {attempt+1}/{max_retries})...")
                time.sleep(wait_time)
            else:
                print(f"  [!] Could not get schedule for {year}: {e}")
                return pd.DataFrame()
    
    print(f"  [!] Failed to get schedule for {year} after {max_retries} retries.")
    return pd.DataFrame()


def detect_overtakes_from_positions(laps_df):
    """
    Detect overtakes by comparing driver positions between consecutive laps.
    
    Logic:
    - If a driver's position improves (lower number) compared to the previous lap,
      AND another driver's position worsens at the same time,
      we flag it as an overtake.
    - We exclude lap 1 (grid start) and pit stop laps to avoid false positives.
    """
    if laps_df.empty:
        return laps_df

    laps_df = laps_df.sort_values(['Driver', 'LapNumber']).copy()
    
    # Previous lap position for each driver
    laps_df['PrevPosition'] = laps_df.groupby('Driver')['Position'].shift(1)
    
    # Position change: negative means gained positions (overtake)
    laps_df['PositionChange'] = laps_df['Position'] - laps_df['PrevPosition']
    
    # Mark overtake: position improved AND not lap 1 AND not a pit in/out lap
    laps_df['Overtake'] = 0
    
    mask = (
        (laps_df['PositionChange'] < 0) &          # Gained position
        (laps_df['LapNumber'] > 1) &                # Not first lap
        (~laps_df['PitInTime'].notna()) &           # Not pitting in
        (~laps_df['PitOutTime'].notna())             # Not coming out of pits
    )
    laps_df.loc[mask, 'Overtake'] = 1
    
    return laps_df


def extract_race_data(session):
    """
    Extract relevant features from a loaded race session.
    
    Returns a DataFrame with per-lap data for each driver including:
    - Position, lap time, sector times
    - Tire compound & age
    - Speed trap data
    - DRS usage (from telemetry if available)
    - Overtake flag
    """
    try:
        laps = session.laps.copy()
        
        if laps.empty:
            return pd.DataFrame()
        
        # Basic columns we need
        columns_to_keep = [
            'Driver', 'DriverNumber', 'LapNumber', 'LapTime', 'Position',
            'Sector1Time', 'Sector2Time', 'Sector3Time',
            'Compound', 'TyreLife', 'FreshTyre',
            'SpeedI1', 'SpeedI2', 'SpeedFL', 'SpeedST',
            'PitInTime', 'PitOutTime', 'IsAccurate'
        ]
        
        # Keep only columns that exist
        available_cols = [c for c in columns_to_keep if c in laps.columns]
        laps = laps[available_cols].copy()
        
        # Convert timedelta columns to seconds
        time_cols = ['LapTime', 'Sector1Time', 'Sector2Time', 'Sector3Time']
        for col in time_cols:
            if col in laps.columns:
                laps[col + '_sec'] = laps[col].dt.total_seconds()
        
        # Add race metadata
        laps['Year'] = session.event['EventDate'].year if hasattr(session.event['EventDate'], 'year') else session.event.year
        laps['Track'] = session.event['EventName']
        laps['TotalLaps'] = laps['LapNumber'].max()
        
        # Detect overtakes
        laps = detect_overtakes_from_positions(laps)
        
        return laps
        
    except Exception as e:
        print(f"    [!] Error extracting race data: {e}")
        return pd.DataFrame()


def compute_gap_to_car_ahead(race_laps):
    """
    For each driver on each lap, compute the gap (in seconds) to the car
    directly ahead in terms of position.
    
    This is a crucial feature for overtake prediction.
    """
    if race_laps.empty or 'LapTime_sec' not in race_laps.columns:
        race_laps['GapToCarAhead'] = np.nan
        return race_laps
    
    gaps = []
    
    for lap_num in race_laps['LapNumber'].unique():
        lap_data = race_laps[race_laps['LapNumber'] == lap_num].copy()
        lap_data = lap_data.sort_values('Position')
        
        for idx, row in lap_data.iterrows():
            pos = row['Position']
            if pos <= 1 or pd.isna(pos):
                gaps.append({'index': idx, 'GapToCarAhead': np.nan})
                continue
            
            # Find the car directly ahead
            car_ahead = lap_data[lap_data['Position'] == pos - 1]
            
            if not car_ahead.empty and not pd.isna(row.get('LapTime_sec')) and not pd.isna(car_ahead.iloc[0].get('LapTime_sec')):
                gap = row['LapTime_sec'] - car_ahead.iloc[0]['LapTime_sec']
                gaps.append({'index': idx, 'GapToCarAhead': gap})
            else:
                gaps.append({'index': idx, 'GapToCarAhead': np.nan})
    
    if gaps:
        gap_df = pd.DataFrame(gaps).set_index('index')
        race_laps['GapToCarAhead'] = gap_df['GapToCarAhead']
    else:
        race_laps['GapToCarAhead'] = np.nan
    
    return race_laps


def compute_speed_difference(race_laps):
    """
    Compute speed difference between a driver and the car directly ahead.
    Uses SpeedST (speed trap) as the primary speed metric.
    """
    if race_laps.empty:
        race_laps['SpeedDiffToAhead'] = np.nan
        return race_laps
    
    speed_col = 'SpeedST' if 'SpeedST' in race_laps.columns else 'SpeedFL'
    
    if speed_col not in race_laps.columns:
        race_laps['SpeedDiffToAhead'] = np.nan
        return race_laps
    
    diffs = []
    
    for lap_num in race_laps['LapNumber'].unique():
        lap_data = race_laps[race_laps['LapNumber'] == lap_num].copy()
        lap_data = lap_data.sort_values('Position')
        
        for idx, row in lap_data.iterrows():
            pos = row['Position']
            if pos <= 1 or pd.isna(pos):
                diffs.append({'index': idx, 'SpeedDiffToAhead': np.nan})
                continue
            
            car_ahead = lap_data[lap_data['Position'] == pos - 1]
            
            if not car_ahead.empty and not pd.isna(row.get(speed_col)) and not pd.isna(car_ahead.iloc[0].get(speed_col)):
                diff = row[speed_col] - car_ahead.iloc[0][speed_col]
                diffs.append({'index': idx, 'SpeedDiffToAhead': diff})
            else:
                diffs.append({'index': idx, 'SpeedDiffToAhead': np.nan})
    
    if diffs:
        diff_df = pd.DataFrame(diffs).set_index('index')
        race_laps['SpeedDiffToAhead'] = diff_df['SpeedDiffToAhead']
    else:
        race_laps['SpeedDiffToAhead'] = np.nan
    
    return race_laps


def compute_tire_age_difference(race_laps):
    """
    Compute tire age difference between a driver and the car ahead.
    Negative means the attacker has fresher tires (advantage).
    """
    if race_laps.empty or 'TyreLife' not in race_laps.columns:
        race_laps['TireAgeDiff'] = np.nan
        return race_laps
    
    diffs = []
    
    for lap_num in race_laps['LapNumber'].unique():
        lap_data = race_laps[race_laps['LapNumber'] == lap_num].copy()
        lap_data = lap_data.sort_values('Position')
        
        for idx, row in lap_data.iterrows():
            pos = row['Position']
            if pos <= 1 or pd.isna(pos):
                diffs.append({'index': idx, 'TireAgeDiff': np.nan})
                continue
            
            car_ahead = lap_data[lap_data['Position'] == pos - 1]
            
            if not car_ahead.empty and not pd.isna(row.get('TyreLife')) and not pd.isna(car_ahead.iloc[0].get('TyreLife')):
                # Positive = attacker has older tires, Negative = attacker has fresher
                diff = row['TyreLife'] - car_ahead.iloc[0]['TyreLife']
                diffs.append({'index': idx, 'TireAgeDiff': diff})
            else:
                diffs.append({'index': idx, 'TireAgeDiff': np.nan})
    
    if diffs:
        diff_df = pd.DataFrame(diffs).set_index('index')
        race_laps['TireAgeDiff'] = diff_df['TireAgeDiff']
    else:
        race_laps['TireAgeDiff'] = np.nan
    
    return race_laps


def collect_season(year):
    """
    Collect data for a single season. Returns DataFrame or empty DataFrame on failure.
    Saves per-season CSV for incremental progress.
    """
    output_path = DATA_DIR / f"raw_{year}.csv"
    
    from datetime import datetime
    current_year = datetime.now().year
    
    # Skip if already collected and it is not the current year
    if output_path.exists() and year != current_year:
        print(f"  [SKIP] {year} already collected, loading from cache...")
        return pd.read_csv(output_path)
    
    schedule = get_race_schedule(year)
    
    if schedule.empty:
        print(f"  [!] No races found for {year}")
        return pd.DataFrame()
    
    season_data = []
    
    for _, event in tqdm(schedule.iterrows(), total=len(schedule), desc=f"  {year} Races", ascii=True):
        race_name = event.get('EventName', event.get('OfficialEventName', 'Unknown'))
        round_num = event.get('RoundNumber', 0)
        
        # Retry logic for rate limits
        max_retries = 3
        for attempt in range(max_retries):
            try:
                # Load race session
                session = fastf1.get_session(year, round_num, 'R')
                session.load(
                    laps=True,
                    telemetry=False,
                    weather=False,
                    messages=False
                )
                
                # Extract race data
                race_laps = extract_race_data(session)
                
                if race_laps.empty:
                    print(f"    [!] No lap data: {race_name}")
                    break
                
                # Compute relative features
                race_laps = compute_gap_to_car_ahead(race_laps)
                race_laps = compute_speed_difference(race_laps)
                race_laps = compute_tire_age_difference(race_laps)
                
                season_data.append(race_laps)
                
                # Rate limit: delay between races
                time.sleep(3)
                break  # Success, exit retry loop
                
            except Exception as e:
                err_msg = str(e)
                if '500 calls/h' in err_msg or 'RateLimitExceeded' in err_msg:
                    wait_time = 60 * (attempt + 1)  # 60s, 120s, 180s
                    print(f"    [RATE LIMIT] Waiting {wait_time}s before retry ({attempt+1}/{max_retries})...")
                    time.sleep(wait_time)
                else:
                    print(f"    [X] Failed: {race_name} - {err_msg}")
                    break  # Non-rate-limit error, skip this race
    
    # Save season data
    if season_data:
        season_df = pd.concat(season_data, ignore_index=True)
        season_df.to_csv(output_path, index=False)
        print(f"  [SAVE] {year}: {len(season_df):,} rows saved to {output_path.name}")
        return season_df
    
    return pd.DataFrame()


def collect_all_data():
    """
    Main data collection pipeline.
    Downloads race data for all specified seasons and saves to CSV.
    Saves per-season files for incremental progress.
    """
    print("=" * 60)
    print("[F1] OVERTAKE DATA COLLECTION")
    print("=" * 60)
    print(f"Seasons: {SEASONS[0]} - {SEASONS[-1]}")
    print(f"Cache: {CACHE_DIR}")
    print(f"Output: {DATA_DIR}")
    print("=" * 60)
    
    all_season_dfs = []
    
    for year in SEASONS:
        print(f"\n[>] Season {year}")
        print("-" * 40)
        
        season_df = collect_season(year)
        
        if not season_df.empty:
            all_season_dfs.append(season_df)
        
        # Extra delay between seasons
        time.sleep(5)
    
    # Combine all seasons into final dataset
    combined = rebuild_combined_csv()
    
    if not combined.empty:
        print("\n" + "=" * 60)
        print("[OK] DATA COLLECTION COMPLETE")
        print("=" * 60)
        return combined
    else:
        print("\n[X] No data collected!")
        return pd.DataFrame()


def rebuild_combined_csv():
    """
    Rebuild raw_race_data.csv from all per-year files.
    Called after any incremental update to keep the combined file in sync.
    """
    all_raw_files = sorted(DATA_DIR.glob("raw_*.csv"))
    raw_files_to_combine = [f for f in all_raw_files if f.name != "raw_race_data.csv"]

    if raw_files_to_combine:
        print(f"[>] Rebuilding combined CSV from {len(raw_files_to_combine)} season files...")
        combined_dfs = [pd.read_csv(f) for f in raw_files_to_combine]
        combined = pd.concat(combined_dfs, ignore_index=True)

        output_path = DATA_DIR / "raw_race_data.csv"
        combined.to_csv(output_path, index=False)

        overtake_count = int(combined['Overtake'].sum()) if 'Overtake' in combined.columns else 0
        print(f"[OK] Combined CSV rebuilt: {len(combined):,} rows, {overtake_count:,} overtakes")
        return combined

    print("[!] No per-year CSV files found to combine.")
    return pd.DataFrame()


def collect_new_races_only():
    """
    Incremental update: only download races that have happened but aren't
    in the current-year CSV yet. Much faster and avoids rate limits.
    
    Returns the number of new races collected.
    """
    from datetime import datetime, timezone

    current_year = datetime.now().year
    output_path = DATA_DIR / f"raw_{current_year}.csv"

    print("=" * 60)
    print(f"[F1] INCREMENTAL UPDATE — {current_year}")
    print("=" * 60)

    # ── 1. Get the schedule and figure out which races have happened ─────
    schedule = get_race_schedule(current_year)
    if schedule.empty:
        print(f"[!] No schedule found for {current_year}")
        return 0

    now = datetime.now(timezone.utc)
    past_events = []
    for _, event in schedule.iterrows():
        event_date = pd.to_datetime(event.get('EventDate'))
        if event_date.tzinfo is None:
            event_date = event_date.tz_localize('UTC')
        # Race data is typically available ~24 hours after the race
        if event_date < now - pd.Timedelta(hours=24):
            past_events.append(event)

    if not past_events:
        print("[!] No past races found in the schedule yet.")
        return 0

    past_race_names = {e.get('EventName', e.get('OfficialEventName', 'Unknown')) for e in past_events}
    print(f"  Races that have happened: {len(past_race_names)}")

    # ── 2. Check which races we already have ────────────────────────────
    already_collected = set()
    existing_df = pd.DataFrame()
    if output_path.exists():
        existing_df = pd.read_csv(output_path, low_memory=False)
        if 'Track' in existing_df.columns:
            already_collected = set(existing_df['Track'].unique())
    print(f"  Races already in CSV:     {len(already_collected)}")

    # ── 3. Find missing races ───────────────────────────────────────────
    missing_events = [e for e in past_events
                      if e.get('EventName', e.get('OfficialEventName', 'Unknown')) not in already_collected]

    if not missing_events:
        print("[OK] All past races already collected — nothing to do.")
        return 0

    missing_names = [e.get('EventName', e.get('OfficialEventName', '?')) for e in missing_events]
    print(f"  NEW races to download:    {len(missing_events)}")
    for name in missing_names:
        print(f"    → {name}")

    # ── 4. Download only the missing races ──────────────────────────────
    new_dfs = []
    for event in missing_events:
        race_name = event.get('EventName', event.get('OfficialEventName', 'Unknown'))
        round_num = event.get('RoundNumber', 0)

        max_retries = 3
        for attempt in range(max_retries):
            try:
                print(f"  [DL] {race_name} (Round {round_num})...")
                session = fastf1.get_session(current_year, round_num, 'R')
                session.load(laps=True, telemetry=False, weather=False, messages=False)

                race_laps = extract_race_data(session)
                if race_laps.empty:
                    print(f"    [!] FastF1 returned no lap data for {race_name}, trying OpenF1...")
                    race_laps = fetch_race_from_openf1(current_year, race_name)
                    if race_laps.empty:
                        print(f"    [X] OpenF1 also returned no data for {race_name}")
                        break

                race_laps = compute_gap_to_car_ahead(race_laps)
                race_laps = compute_speed_difference(race_laps)
                race_laps = compute_tire_age_difference(race_laps)

                new_dfs.append(race_laps)
                print(f"    [OK] {race_name}: {len(race_laps):,} rows")
                time.sleep(3)
                break
            except Exception as e:
                err_msg = str(e)
                if '500 calls/h' in err_msg or 'RateLimitExceeded' in err_msg:
                    wait_time = 60 * (attempt + 1)
                    print(f"    [RATE LIMIT] Waiting {wait_time}s ({attempt+1}/{max_retries})...")
                    time.sleep(wait_time)
                else:
                    print(f"    [X] FastF1 failed: {race_name} — {err_msg}")
                    print(f"    [>] Trying OpenF1 fallback...")
                    fallback_df = fetch_race_from_openf1(current_year, race_name)
                    if not fallback_df.empty:
                        fallback_df = compute_gap_to_car_ahead(fallback_df)
                        fallback_df = compute_speed_difference(fallback_df)
                        fallback_df = compute_tire_age_difference(fallback_df)
                        new_dfs.append(fallback_df)
                        print(f"    [OK] {race_name} (via OpenF1): {len(fallback_df):,} rows")
                    else:
                        print(f"    [X] OpenF1 fallback also failed for {race_name}")
                    break

    if not new_dfs:
        print("[!] No new data collected.")
        return 0

    # ── 5. Append to the existing per-year CSV ──────────────────────────
    new_data = pd.concat(new_dfs, ignore_index=True)

    if not existing_df.empty:
        updated = pd.concat([existing_df, new_data], ignore_index=True)
    else:
        updated = new_data

    updated.to_csv(output_path, index=False)
    print(f"[SAVE] {output_path.name}: now {len(updated):,} rows ({len(new_dfs)} new races added)")

    # ── 6. Rebuild the combined CSV ─────────────────────────────────────
    rebuild_combined_csv()

    print("=" * 60)
    print(f"[OK] INCREMENTAL UPDATE COMPLETE — {len(new_dfs)} new race(s)")
    print("=" * 60)

    return len(new_dfs)


if __name__ == "__main__":
    collect_all_data()

