"""
F1 Overtake Dataset — Feature Engineering Pipeline
===================================================
Transforms raw race data into ML-ready features.

Input:  raw_race_data.csv (from data_collection.py)
Output: dataset.csv (ML-ready training dataset)
"""

import pandas as pd
import numpy as np
from pathlib import Path

# ─── Configuration ───────────────────────────────────────────────────────────

DATA_DIR = Path(__file__).parent / "data"


def load_raw_data():
    """Load the raw race data collected by data_collection.py"""
    path = DATA_DIR / "raw_race_data.csv"
    
    if not path.exists():
        raise FileNotFoundError(
            f"Raw data not found at {path}.\n"
            "Run data_collection.py first to download F1 race data."
        )
    
    df = pd.read_csv(path)
    print(f"[>] Loaded raw data: {len(df):,} rows")
    return df


def encode_tire_compound(df):
    """
    Encode tire compounds as numerical values.
    Softer tires = lower number = faster but less durable.
    """
    compound_map = {
        'SOFT': 0,
        'MEDIUM': 1,
        'HARD': 2,
        'INTERMEDIATE': 3,
        'WET': 4
    }
    
    if 'Compound' in df.columns:
        df['CompoundEncoded'] = df['Compound'].map(compound_map).fillna(-1).astype(int)
    else:
        df['CompoundEncoded'] = -1
    
    return df


def compute_compound_of_car_ahead(df):
    """
    Get the tire compound of the car directly ahead for comparison.
    """
    if 'Compound' not in df.columns:
        df['CompoundAhead'] = -1
        df['CompoundAheadEncoded'] = -1
        return df
    
    compound_map = {
        'SOFT': 0,
        'MEDIUM': 1,
        'HARD': 2,
        'INTERMEDIATE': 3,
        'WET': 4
    }
    
    ahead_compounds = []
    
    for (year, track, lap_num), group in df.groupby(['Year', 'Track', 'LapNumber']):
        group = group.sort_values('Position')
        
        for idx, row in group.iterrows():
            pos = row['Position']
            if pos <= 1 or pd.isna(pos):
                ahead_compounds.append({'index': idx, 'CompoundAhead': np.nan})
                continue
            
            car_ahead = group[group['Position'] == pos - 1]
            if not car_ahead.empty:
                ahead_compounds.append({'index': idx, 'CompoundAhead': car_ahead.iloc[0]['Compound']})
            else:
                ahead_compounds.append({'index': idx, 'CompoundAhead': np.nan})
    
    if ahead_compounds:
        ahead_df = pd.DataFrame(ahead_compounds).set_index('index')
        df['CompoundAhead'] = ahead_df['CompoundAhead']
        df['CompoundAheadEncoded'] = df['CompoundAhead'].map(compound_map).fillna(-1).astype(int)
    
    return df


def add_race_progress_features(df):
    """
    Add features related to race progress / situation.
    """
    # Race progress (0 to 1)
    df['RaceProgress'] = np.where(
        df['TotalLaps'] > 0,
        df['LapNumber'] / df['TotalLaps'],
        0
    )
    
    # Laps remaining
    df['LapsRemaining'] = df['TotalLaps'] - df['LapNumber']
    
    # Is it early race? (first 20%)
    df['IsEarlyRace'] = (df['RaceProgress'] < 0.2).astype(int)
    
    # Is it late race? (last 20%)
    df['IsLateRace'] = (df['RaceProgress'] > 0.8).astype(int)
    
    return df


def add_drs_proxy_feature(df):
    """
    Approximate DRS availability.
    
    DRS is available when:
    - Gap to car ahead < 1.0 second (within DRS detection zone)
    - After a certain number of laps (usually lap 3+)
    
    Note: This is a proxy since exact DRS status requires telemetry.
    Real DRS detection happens at specific points on track.
    """
    df['DRS_Likely'] = 0
    
    mask = (
        (df['GapToCarAhead'].abs() < 1.0) &  # Within 1 second
        (df['LapNumber'] > 2) &                # After DRS activation lap
        (df['GapToCarAhead'].notna())
    )
    
    df.loc[mask, 'DRS_Likely'] = 1
    
    return df


def encode_track(df):
    """
    Encode tracks with overtaking characteristics.
    
    Categories:
    0 = Low overtaking (street circuits: Monaco, Singapore, etc.)
    1 = Medium overtaking (mixed: Silverstone, Suzuka, etc.)
    2 = High overtaking (long straights: Monza, Spa, Baku, etc.)
    """
    # Known high-overtaking circuits
    high_overtake_tracks = [
        'monza', 'bahrain', 'baku', 'shanghai', 'interlagos', 'sao paulo',
        'jeddah', 'saudi', 'austin', 'cota', 'mexico', 'lusail', 'qatar',
        'spa', 'belgian'
    ]
    
    # Known low-overtaking circuits
    low_overtake_tracks = [
        'monaco', 'singapore', 'hungarian', 'hungaroring', 'imola',
        'zandvoort', 'dutch'
    ]
    
    def classify_track(track_name):
        if pd.isna(track_name):
            return 1
        name_lower = str(track_name).lower()
        for t in high_overtake_tracks:
            if t in name_lower:
                return 2
        for t in low_overtake_tracks:
            if t in name_lower:
                return 0
        return 1  # Default: medium
    
    df['TrackOvertakeRating'] = df['Track'].apply(classify_track)
    
    return df


def add_sector_time_delta(df):
    """
    Compute sector time deltas between a driver and the car ahead.
    Negative delta = driver is faster in that sector.
    """
    for sector in ['Sector1Time_sec', 'Sector2Time_sec', 'Sector3Time_sec']:
        delta_col = sector.replace('Time_sec', 'Delta')
        
        if sector not in df.columns:
            df[delta_col] = np.nan
            continue
        
        deltas = []
        
        for (year, track, lap_num), group in df.groupby(['Year', 'Track', 'LapNumber']):
            group = group.sort_values('Position')
            
            for idx, row in group.iterrows():
                pos = row['Position']
                if pos <= 1 or pd.isna(pos):
                    deltas.append({'index': idx, delta_col: np.nan})
                    continue
                
                car_ahead = group[group['Position'] == pos - 1]
                
                if not car_ahead.empty and not pd.isna(row.get(sector)) and not pd.isna(car_ahead.iloc[0].get(sector)):
                    delta = row[sector] - car_ahead.iloc[0][sector]
                    deltas.append({'index': idx, delta_col: delta})
                else:
                    deltas.append({'index': idx, delta_col: np.nan})
        
        if deltas:
            delta_df = pd.DataFrame(deltas).set_index('index')
            df[delta_col] = delta_df[delta_col]
    
    return df


def select_final_features(df):
    """
    Select and rename the final features for ML training.
    Drop rows with too many missing values.
    """
    feature_columns = [
        # Target
        'Overtake',
        
        # Core features
        'GapToCarAhead',
        'SpeedDiffToAhead',
        'TireAgeDiff',
        'CompoundEncoded',
        'CompoundAheadEncoded',
        'TyreLife',
        'DRS_Likely',
        'Position',
        'LapNumber',
        'RaceProgress',
        'LapsRemaining',
        'TrackOvertakeRating',
        
        # Sector deltas
        'Sector1Delta',
        'Sector2Delta',
        'Sector3Delta',
        
        # Speed metrics
        'SpeedI1',
        'SpeedI2',
        'SpeedFL',
        'SpeedST',
        
        # Situational
        'IsEarlyRace',
        'IsLateRace',
        
        # Metadata (for analysis, not training)
        'Driver',
        'Year',
        'Track',
    ]
    
    # Keep only available columns
    available = [c for c in feature_columns if c in df.columns]
    df_final = df[available].copy()
    
    # Remove rows where target is missing
    df_final = df_final.dropna(subset=['Overtake'])
    
    # Remove rows where key features are all missing
    key_features = ['GapToCarAhead', 'SpeedDiffToAhead', 'TireAgeDiff']
    available_key = [f for f in key_features if f in df_final.columns]
    if available_key:
        df_final = df_final.dropna(subset=available_key, how='all')
    
    # Fill remaining NaN with median for numeric columns
    numeric_cols = df_final.select_dtypes(include=[np.number]).columns
    for col in numeric_cols:
        if col != 'Overtake':
            df_final[col] = df_final[col].fillna(df_final[col].median())
    
    return df_final


def run_feature_engineering():
    """
    Complete feature engineering pipeline.
    """
    print("=" * 60)
    print("[FE] F1 OVERTAKE - FEATURE ENGINEERING")
    print("=" * 60)
    
    # Step 1: Load raw data
    df = load_raw_data()
    
    # Step 2: Encode tire compounds
    print("[>] Encoding tire compounds...")
    df = encode_tire_compound(df)
    
    # Step 3: Get compound of car ahead
    print("[>] Computing car ahead compound...")
    df = compute_compound_of_car_ahead(df)
    
    # Step 4: Add race progress features
    print("[>] Adding race progress features...")
    df = add_race_progress_features(df)
    
    # Step 5: Add DRS proxy
    print("[>] Computing DRS proxy...")
    df = add_drs_proxy_feature(df)
    
    # Step 6: Encode track characteristics
    print("[>] Encoding track characteristics...")
    df = encode_track(df)
    
    # Step 7: Add sector time deltas
    print("[>] Computing sector time deltas...")
    df = add_sector_time_delta(df)
    
    # Step 8: Select final features
    print("[>] Selecting final features...")
    df_final = select_final_features(df)
    
    # Save
    output_path = DATA_DIR / "dataset.csv"
    df_final.to_csv(output_path, index=False)
    
    print("\n" + "=" * 60)
    print("[OK] FEATURE ENGINEERING COMPLETE")
    print("=" * 60)
    print(f"  Total samples: {len(df_final):,}")
    print(f"  Features: {len(df_final.columns)}")
    print(f"  Overtakes (1): {(df_final['Overtake'] == 1).sum():,}")
    print(f"  Non-overtakes (0): {(df_final['Overtake'] == 0).sum():,}")
    print(f"  Overtake rate: {df_final['Overtake'].mean():.2%}")
    print(f"\n  Feature columns:")
    for col in df_final.columns:
        if col not in ['Driver', 'Year', 'Track']:
            null_pct = df_final[col].isna().mean() * 100
            print(f"    • {col:<25} (null: {null_pct:.1f}%)")
    print(f"\n  Saved to: {output_path}")
    print("=" * 60)
    
    return df_final


if __name__ == "__main__":
    run_feature_engineering()
