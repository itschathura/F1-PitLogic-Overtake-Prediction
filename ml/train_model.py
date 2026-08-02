"""
F1 Overtake Dataset — Model Training
=====================================
Trains and compares three ML models:
  1. Logistic Regression (baseline)
  2. Random Forest
  3. XGBoost (primary)

Input:  dataset.csv (from feature_engineering.py)
Output: models/best_model.pkl, models/model_metrics.json
"""

import pandas as pd
import numpy as np
import json
import joblib
from pathlib import Path
from sklearn.model_selection import train_test_split, cross_val_score, GridSearchCV
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    roc_auc_score, confusion_matrix, classification_report
)
import warnings
import sys

warnings.filterwarnings('ignore')

# Force UTF-8 output on Windows
if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

# Check if XGBoost is available
try:
    from xgboost import XGBClassifier
    HAS_XGBOOST = True
except ImportError:
    HAS_XGBOOST = False
    print("[!] XGBoost not installed. Install with: pip install xgboost")

# ─── Configuration ───────────────────────────────────────────────────────────

DATA_DIR = Path(__file__).parent / "data"
MODEL_DIR = Path(__file__).parent / "models"
MODEL_DIR.mkdir(exist_ok=True)

# Features to use for training (exclude metadata columns)
METADATA_COLS = ['Driver', 'Year', 'Track']
TARGET_COL = 'Overtake'

# Train/test split
TEST_SIZE = 0.2
RANDOM_STATE = 42


def load_dataset():
    """Load the ML-ready dataset."""
    path = DATA_DIR / "dataset.csv"
    
    if not path.exists():
        raise FileNotFoundError(
            f"Dataset not found at {path}.\n"
            "Run feature_engineering.py first."
        )
    
    df = pd.read_csv(path)
    print(f"[>] Loaded dataset: {len(df):,} samples")
    print(f"   Overtakes: {(df[TARGET_COL] == 1).sum():,} ({df[TARGET_COL].mean():.2%})")
    return df


def prepare_data(df):
    """
    Prepare feature matrix X and target vector y.
    Handles class imbalance awareness.
    """
    # Separate features and target
    feature_cols = [c for c in df.columns if c not in METADATA_COLS + [TARGET_COL]]
    
    X = df[feature_cols].copy()
    y = df[TARGET_COL].copy()
    
    # Handle any remaining non-numeric columns
    for col in X.columns:
        if X[col].dtype == 'object':
            X = X.drop(columns=[col])
    
    # Fill any remaining NaN
    X = X.fillna(X.median())
    
    print(f"\n[>] Feature matrix: {X.shape}")
    print(f"   Features: {list(X.columns)}")
    print(f"   Class distribution:")
    print(f"     No overtake (0): {(y == 0).sum():,}")
    print(f"     Overtake (1):    {(y == 1).sum():,}")
    
    # Train/test split (stratified to maintain class ratio)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=TEST_SIZE, random_state=RANDOM_STATE, stratify=y
    )
    
    print(f"\n   Train: {len(X_train):,} | Test: {len(X_test):,}")
    
    return X_train, X_test, y_train, y_test, feature_cols


def evaluate_model(model, X_test, y_test, model_name):
    """
    Evaluate a trained model and return metrics dict.
    """
    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1] if hasattr(model, 'predict_proba') else y_pred
    
    metrics = {
        'model': model_name,
        'accuracy': round(accuracy_score(y_test, y_pred), 4),
        'precision': round(precision_score(y_test, y_pred, zero_division=0), 4),
        'recall': round(recall_score(y_test, y_pred, zero_division=0), 4),
        'f1_score': round(f1_score(y_test, y_pred, zero_division=0), 4),
        'auc_roc': round(roc_auc_score(y_test, y_prob), 4),
    }
    
    return metrics


def train_logistic_regression(X_train, y_train, X_test, y_test):
    """Train Logistic Regression baseline model."""
    print("\n" + "-" * 50)
    print("[LR] Training: Logistic Regression (Baseline)")
    print("-" * 50)
    
    # Scale features for LR
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)
    
    model = LogisticRegression(
        max_iter=1000,
        class_weight='balanced',  # Handle imbalanced classes
        random_state=RANDOM_STATE
    )
    
    model.fit(X_train_scaled, y_train)
    
    # Cross-validation score
    cv_scores = cross_val_score(model, X_train_scaled, y_train, cv=5, scoring='f1')
    print(f"   CV F1-Score: {cv_scores.mean():.4f} (+/- {cv_scores.std():.4f})")
    
    metrics = evaluate_model(model, X_test_scaled, y_test, 'Logistic Regression')
    
    # Store scaler with model for later use
    model._scaler = scaler
    
    return model, metrics


def train_random_forest(X_train, y_train, X_test, y_test):
    """Train Random Forest model."""
    print("\n" + "-" * 50)
    print("[RF] Training: Random Forest")
    print("-" * 50)
    
    model = RandomForestClassifier(
        n_estimators=200,
        max_depth=15,
        min_samples_split=10,
        min_samples_leaf=5,
        class_weight='balanced',
        random_state=RANDOM_STATE,
        n_jobs=-1
    )
    
    model.fit(X_train, y_train)
    
    cv_scores = cross_val_score(model, X_train, y_train, cv=5, scoring='f1')
    print(f"   CV F1-Score: {cv_scores.mean():.4f} (+/- {cv_scores.std():.4f})")
    
    metrics = evaluate_model(model, X_test, y_test, 'Random Forest')
    
    return model, metrics


def train_xgboost(X_train, y_train, X_test, y_test):
    """Train XGBoost model (primary model)."""
    if not HAS_XGBOOST:
        print("\n[!] Skipping XGBoost (not installed)")
        return None, None
    
    print("\n" + "-" * 50)
    print("[XGB] Training: XGBoost (Primary)")
    print("-" * 50)
    
    # Calculate scale_pos_weight for imbalanced classes
    n_negative = (y_train == 0).sum()
    n_positive = (y_train == 1).sum()
    scale_pos_weight = n_negative / n_positive if n_positive > 0 else 1
    
    model = XGBClassifier(
        n_estimators=300,
        max_depth=8,
        learning_rate=0.05,
        subsample=0.8,
        colsample_bytree=0.8,
        scale_pos_weight=scale_pos_weight,
        random_state=RANDOM_STATE,
        eval_metric='logloss',
        use_label_encoder=False
    )
    
    model.fit(
        X_train, y_train,
        eval_set=[(X_test, y_test)],
        verbose=False
    )
    
    cv_scores = cross_val_score(model, X_train, y_train, cv=5, scoring='f1')
    print(f"   CV F1-Score: {cv_scores.mean():.4f} (+/- {cv_scores.std():.4f})")
    
    metrics = evaluate_model(model, X_test, y_test, 'XGBoost')
    
    return model, metrics


def print_comparison_table(all_metrics):
    """Print a comparison table of all models."""
    print("\n" + "=" * 70)
    print("[>] MODEL COMPARISON")
    print("=" * 70)
    
    header = f"{'Model':<25} {'Accuracy':>10} {'Precision':>10} {'Recall':>10} {'F1':>10} {'AUC':>10}"
    print(header)
    print("-" * 70)
    
    best_f1 = 0
    best_model_name = ""
    
    for m in all_metrics:
        row = f"{m['model']:<25} {m['accuracy']:>10.4f} {m['precision']:>10.4f} {m['recall']:>10.4f} {m['f1_score']:>10.4f} {m['auc_roc']:>10.4f}"
        print(row)
        if m['f1_score'] > best_f1:
            best_f1 = m['f1_score']
            best_model_name = m['model']
    
    print("-" * 70)
    print(f"[BEST] Best model: {best_model_name} (F1: {best_f1:.4f})")
    print("=" * 70)
    
    return best_model_name


def save_model(model, feature_names, metrics, model_name):
    """Save the best model and metadata."""
    model_path = MODEL_DIR / "best_model.pkl"
    meta_path = MODEL_DIR / "model_metadata.json"
    metrics_path = MODEL_DIR / "model_metrics.json"
    
    # Save model
    joblib.dump(model, model_path)
    print(f"\n[SAVE] Model saved: {model_path}")
    
    # Save metadata
    metadata = {
        'model_name': model_name,
        'features': feature_names,
        'n_features': len(feature_names),
        'needs_scaling': hasattr(model, '_scaler'),
    }
    
    with open(meta_path, 'w') as f:
        json.dump(metadata, f, indent=2)
    print(f"[SAVE] Metadata saved: {meta_path}")
    
    # Save all metrics
    with open(metrics_path, 'w') as f:
        json.dump(metrics, f, indent=2)
    print(f"[SAVE] Metrics saved: {metrics_path}")


def get_feature_importance(model, feature_names, model_name):
    """Extract and display feature importance."""
    print("\n" + "-" * 50)
    print("[>] FEATURE IMPORTANCE")
    print("-" * 50)
    
    if hasattr(model, 'feature_importances_'):
        importances = model.feature_importances_
    elif hasattr(model, 'coef_'):
        importances = np.abs(model.coef_[0])
    else:
        print("   Feature importance not available for this model.")
        return
    
    # Sort by importance
    feat_imp = sorted(zip(feature_names, importances), key=lambda x: x[1], reverse=True)
    
    for name, imp in feat_imp[:15]:
        bar = "█" * int(imp * 50)
        print(f"   {name:<25} {imp:.4f} {bar}")


def run_training():
    """Main training pipeline."""
    print("=" * 60)
    print("[ML] F1 OVERTAKE - MODEL TRAINING")
    print("=" * 60)
    
    # Load data
    df = load_dataset()
    
    # Prepare features
    X_train, X_test, y_train, y_test, feature_cols = prepare_data(df)
    
    # Train all models
    models = {}
    all_metrics = []
    
    # 1. Logistic Regression
    lr_model, lr_metrics = train_logistic_regression(X_train, y_train, X_test, y_test)
    models['Logistic Regression'] = lr_model
    all_metrics.append(lr_metrics)
    
    # 2. Random Forest
    rf_model, rf_metrics = train_random_forest(X_train, y_train, X_test, y_test)
    models['Random Forest'] = rf_model
    all_metrics.append(rf_metrics)
    
    # 3. XGBoost
    xgb_model, xgb_metrics = train_xgboost(X_train, y_train, X_test, y_test)
    if xgb_model is not None:
        models['XGBoost'] = xgb_model
        all_metrics.append(xgb_metrics)
    
    # Compare models
    best_name = print_comparison_table(all_metrics)
    best_model = models[best_name]
    
    # Feature importance
    feature_names = [c for c in X_train.columns]
    get_feature_importance(best_model, feature_names, best_name)
    
    # Save best model
    save_model(best_model, feature_names, all_metrics, best_name)
    
    print("\n[OK] Training complete! Best model saved to models/best_model.pkl")
    
    return best_model, all_metrics


if __name__ == "__main__":
    run_training()
