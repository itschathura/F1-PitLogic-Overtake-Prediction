# 🏁 F1 Overtake Predictor - User Manual

Welcome to the F1 Overtake Predictor! This tool uses machine learning (XGBoost) trained on 100,000+ laps of historical F1 data to predict the probability of an overtake in real-time. 

Here is a simple guide on how to use the Dashboard.

## 1. Getting Started
When you open the application (usually at `http://localhost:5173`), you will see the **Main Command Center**. 
- Make sure the status indicator at the top right says **"🟢 ORCHESTRATOR ONLINE"**. This means the frontend UI has successfully connected to the Python AI model.

## 2. Understanding the Main Screen
The dashboard is split into two main sections:

### The Visualization Graph (Left Side)
This is the "Brain" of the application. 
- **The Core (Center):** Represents the XGBoost AI model. You will see small glowing dots (data packets) animating towards it. This shows that data is continuously being fed into the AI.
- **Output Plate (Bottom):** Displays the final prediction. 
  - **OVERTAKE LIKELY (Green):** The AI believes the car behind will overtake.
  - **POSITION HOLD (Red):** The AI believes the defending car will keep its position.
  - It also shows the exact Probability Percentage (e.g., 84.5%).

### The Telemetry Controls (Right Side)
This is where you, the user, play the role of the Race Engineer. You can change real-time race variables using the sliders to simulate different scenarios.

## 3. How to Use the Controls (Sliders)

Try adjusting the following sliders and watch how the AI's prediction changes instantly:

* **DRS Status (Toggle):** 
  - Click to switch between ENABLED (Green) and DISABLED (Red). 
  - *Tip: Turning DRS ON will significantly increase the overtake probability.*

* **Gap Ahead (0.0s to 5.0s):** 
  - The time gap between the attacking car and the defending car.
  - *Tip: Bring this down below 1.0s to simulate getting into the DRS zone.*

* **Speed Delta (-30 km/h to +50 km/h):**
  - How much faster (or slower) the attacking car is compared to the defending car.
  - *Tip: Increase this to +15 km/h to simulate a massive slipstream advantage.*

* **Tire Age Delta (-20 laps to +20 laps):**
  - Compares tire freshness. A negative number (e.g., -5) means the attacking car has *newer* tires by 5 laps. A positive number means they have *older* tires.
  - *Tip: Set this to -10 to simulate the attacking car just coming out of the pits for fresh tires (Undercut advantage).*

* **Compound Selection (0=Soft, 1=Medium, 2=Hard):**
  - Set the tire compound for both cars. 
  - *Tip: Soft (0) vs Hard (2) gives a massive grip advantage.*

## 4. Reading the "Feature Impact" (SHAP)
Below the main graph on the left, you will see a section called **"ORCHESTRATOR FEATURE IMPACT"**.
When the AI makes a prediction, it explains *why* it made that choice using horizontal bars:
- **Green Bars (+):** This specific variable (e.g., having DRS enabled) helped *increase* the chance of an overtake.
- **Red Bars (-):** This specific variable (e.g., being 2.0s behind) is *preventing* an overtake.

## Example Scenario to Try
1. Set **Gap Ahead** to `0.4s` (Very close).
2. Set **DRS Status** to `ENABLED`.
3. Set **Tire Age Delta** to `-8 laps` (Attacking car has fresher tires).
4. Watch the glowing core turn Green and output **OVERTAKE LIKELY** with a high probability (80%+)!
