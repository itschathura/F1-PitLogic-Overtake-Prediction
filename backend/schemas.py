from pydantic import BaseModel, Field
from typing import List, Optional

class OvertakeRequest(BaseModel):
    gap_to_car_ahead: float = Field(..., description="Gap to the car ahead in seconds", example=0.5)
    speed_diff_to_ahead: float = Field(..., description="Speed difference to the car ahead in km/h", example=15.0)
    tire_age_diff: int = Field(..., description="Difference in tire age (laps)", example=-5)
    compound_encoded: int = Field(..., description="Encoded tire compound (0=Soft, 1=Medium, 2=Hard, etc)", example=0)
    compound_ahead_encoded: int = Field(..., description="Encoded tire compound of car ahead", example=2)
    tyre_life: int = Field(..., description="Age of current tires in laps", example=10)
    drs_likely: int = Field(..., description="1 if DRS is likely enabled, 0 otherwise", example=1)
    position: int = Field(..., description="Current race position", example=3)
    lap_number: int = Field(..., description="Current lap number", example=40)
    race_progress: float = Field(..., description="Race progress percentage (0.0 to 1.0)", example=0.75)
    laps_remaining: int = Field(..., description="Number of laps remaining in the race", example=13)
    track_overtake_rating: int = Field(..., description="Historical overtake rating of the track (0-10)", example=8)
    sector1_delta: float = Field(0.0, description="Sector 1 time delta")
    sector2_delta: float = Field(0.0, description="Sector 2 time delta")
    sector3_delta: float = Field(0.0, description="Sector 3 time delta")
    speed_i1: float = Field(250.0, description="Speed at intermediate 1")
    speed_i2: float = Field(260.0, description="Speed at intermediate 2")
    speed_fl: float = Field(300.0, description="Speed at finish line")
    speed_st: float = Field(310.0, description="Speed trap")
    is_early_race: int = Field(..., description="1 if early in the race, 0 otherwise", example=0)
    is_late_race: int = Field(..., description="1 if late in the race, 0 otherwise", example=1)

class OvertakeResponse(BaseModel):
    overtake_probability: float = Field(..., description="Probability of an overtake occurring (0.0 to 1.0)")
    prediction: bool = Field(..., description="True if overtake is predicted")
    feature_importance: dict = Field(default_factory=dict, description="Importance of top features for this prediction")
