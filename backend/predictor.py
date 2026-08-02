import joblib
import pandas as pd
import numpy as np
import shap
from pathlib import Path

# Load model
MODEL_PATH = Path(__file__).parent.parent / "ml" / "models" / "best_model.pkl"

class OvertakePredictor:
    def __init__(self):
        self.model = None
        self.explainer = None
        self._load_model()
        
    def _load_model(self):
        try:
            self.model = joblib.load(MODEL_PATH)
            # Create SHAP explainer for feature importance if it's a tree model
            try:
                self.explainer = shap.TreeExplainer(self.model)
            except:
                pass
        except Exception as e:
            print(f"Failed to load model: {e}")
            
    def predict(self, features_dict):
        if self.model is None:
            raise Exception("Model is not loaded")
            
        # Convert to DataFrame to match expected feature names
        df = pd.DataFrame([features_dict])
        
        # Make prediction
        prob = self.model.predict_proba(df)[0][1]
        prediction = bool(self.model.predict(df)[0])
        
        # Calculate local feature importance using SHAP if available
        feature_importance = {}
        if self.explainer:
            shap_values = self.explainer.shap_values(df)
            
            # For XGBoost, shap_values might be a list (multiclass) or array
            if isinstance(shap_values, list):
                vals = shap_values[1][0]
            else:
                vals = shap_values[0]
                
            # Create dictionary of top features
            feature_impacts = {col: float(val) for col, val in zip(df.columns, vals)}
            # Sort by absolute impact
            sorted_impacts = sorted(feature_impacts.items(), key=lambda x: abs(x[1]), reverse=True)
            
            # Keep top 5
            feature_importance = {k: v for k, v in sorted_impacts[:5]}
            
        return {
            "overtake_probability": float(prob),
            "prediction": prediction,
            "feature_importance": feature_importance
        }

# Singleton instance
predictor = OvertakePredictor()
