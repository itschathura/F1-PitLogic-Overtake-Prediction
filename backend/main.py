from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from schemas import OvertakeRequest, OvertakeResponse
from predictor import predictor
from race_data import (
    get_available_races, get_race_laps,
    get_race_summary, get_drivers_battle
)
from llm_service import get_ai_narrative
from scheduler import start_scheduler, stop_scheduler, run_data_collection_job, is_update_running
import threading
import uvicorn
import json
from pathlib import Path


app = FastAPI(
    title="F1 AI Analytics Platform API",
    description="Full F1 analytics including overtake prediction, race replay, and telemetry",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def startup_event():
    start_scheduler()

@app.on_event("shutdown")
def shutdown_event():
    stop_scheduler()

# ─── Health & Model ──────────────────────────────────────────────────────────

@app.get("/")
def read_root():
    return {"message": "F1 AI Analytics Platform API v2.0"}

@app.get("/health")
def health_check():
    if predictor.model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")
    return {"status": "healthy", "model_loaded": True}

@app.get("/model/metrics")
def get_model_metrics():
    metrics_path = Path(__file__).parent.parent / "ml" / "models" / "model_metrics.json"
    if metrics_path.exists():
        with open(metrics_path, "r") as f:
            return json.load(f)
    return {"error": "Metrics not found"}

@app.post("/predict", response_model=OvertakeResponse)
def predict_overtake(request: OvertakeRequest):
    try:
        features = {
            'GapToCarAhead': request.gap_to_car_ahead,
            'SpeedDiffToAhead': request.speed_diff_to_ahead,
            'TireAgeDiff': request.tire_age_diff,
            'CompoundEncoded': request.compound_encoded,
            'CompoundAheadEncoded': request.compound_ahead_encoded,
            'TyreLife': request.tyre_life,
            'DRS_Likely': request.drs_likely,
            'Position': request.position,
            'LapNumber': request.lap_number,
            'RaceProgress': request.race_progress,
            'LapsRemaining': request.laps_remaining,
            'TrackOvertakeRating': request.track_overtake_rating,
            'Sector1Delta': request.sector1_delta,
            'Sector2Delta': request.sector2_delta,
            'Sector3Delta': request.sector3_delta,
            'SpeedI1': request.speed_i1,
            'SpeedI2': request.speed_i2,
            'SpeedFL': request.speed_fl,
            'SpeedST': request.speed_st,
            'IsEarlyRace': request.is_early_race,
            'IsLateRace': request.is_late_race
        }
        result = predictor.predict(features)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ─── Race Analytics Endpoints ────────────────────────────────────────────────

@app.get("/api/races")
def list_races():
    """List all available races from the dataset."""
    try:
        races = get_available_races()
        return {"races": races}
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/races/{year}/{slug}/laps")
def race_laps(year: int, slug: str):
    """Get all lap data for a specific race."""
    try:
        data = get_race_laps(year, slug)
        if data is None:
            raise HTTPException(status_code=404, detail=f"Race not found: {year}/{slug}")
        return {"laps": data, "count": len(data)}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/races/{year}/{slug}/summary")
def race_summary(year: int, slug: str):
    """Get race summary statistics."""
    try:
        data = get_race_summary(year, slug)
        if data is None:
            raise HTTPException(status_code=404, detail=f"Race not found: {year}/{slug}")
        
        data["ai_narrative"] = get_ai_narrative(data)
        return data
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/races/{year}/{slug}/battle")
def driver_battle(
    year: int, slug: str,
    driver_a: str = Query(..., description="First driver code, e.g. VER"),
    driver_b: str = Query(..., description="Second driver code, e.g. HAM")
):
    """Get head-to-head battle data between two drivers."""
    try:
        data = get_drivers_battle(year, slug, driver_a, driver_b)
        if data is None:
            raise HTTPException(status_code=404, detail="Race or drivers not found")
        return data
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/admin/trigger-update")
def trigger_update():
    """Manually trigger the incremental data collection in the background."""
    if is_update_running():
        return {"message": "An update is already in progress.", "status": "running"}
    thread = threading.Thread(target=run_data_collection_job, daemon=True)
    thread.start()
    return {"message": "Incremental data update triggered in the background.", "status": "started"}

@app.get("/api/admin/update-status")
def update_status():
    """Check if a data update is currently running."""
    return {"running": is_update_running()}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

# Trigger reload
