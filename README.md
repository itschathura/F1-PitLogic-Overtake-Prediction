# F1 Overtake Prediction Web App

A machine learning-powered web application that predicts the probability of overtakes during F1 races.

## Project Structure

```
F1 overtake prediction/
├── ml/                          # Machine Learning pipeline
│   ├── data/                    # Generated datasets
│   ├── models/                  # Saved trained models
│   ├── data_collection.py       # FastF1 data download
│   ├── feature_engineering.py   # Feature extraction
│   ├── train_model.py           # Model training
│   └── evaluate_model.py        # Model evaluation
├── backend/                     # FastAPI backend
│   ├── main.py
│   ├── predictor.py
│   ├── schemas.py
│   └── requirements.txt
├── frontend/                    # React + Vite frontend
│   └── ...
└── README.md
```

## Tech Stack

- **ML**: Python, FastF1, XGBoost, Scikit-learn, SHAP
- **Backend**: FastAPI, Uvicorn
- **Frontend**: React, Vite, Chart.js
- **Deployment**: Vercel (frontend) + Render (backend)

## Data Source

- FastF1 library (2019-2025 seasons)
- Real F1 race telemetry and timing data



<!-- python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload

python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload -->
