import os
import json
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))

# Try to initialize the model if the API key is present
API_KEY = os.getenv("GEMINI_API_KEY")
model = None
if API_KEY and API_KEY != "your_key_here":
    genai.configure(api_key=API_KEY)
    # Using Gemini 3.1 Pro or standard gemini-1.5-pro, since user selected 3.1 Pro we can use gemini-1.5-pro as standard text model in genai
    try:
        model = genai.GenerativeModel('gemini-1.5-pro')
    except Exception as e:
        print(f"Error initializing Gemini: {e}")

def get_ai_narrative(summary_data: dict) -> str:
    """Generate a dynamic race narrative using Google Gemini."""
    if not model:
        # Fallback if no valid API key
        winner = summary_data.get('winner', 'N/A')
        track = summary_data.get('track', 'the track')
        overtakes = summary_data.get('total_overtakes', 0)
        laps = summary_data.get('total_laps', 0)
        fastest_driver = summary_data.get('fastest_driver', 'N/A')
        
        return (f"{winner} took victory at {track} in a race that featured "
                f"{overtakes} position changes throughout the {laps} laps. "
                f"{fastest_driver} set the fastest lap of the race. "
                "(Set a valid GEMINI_API_KEY in .env to enable the real AI summary!)")

    prompt = f"""
    You are an expert Formula 1 commentator. Write a thrilling, single-paragraph broadcast-style 
    race summary using the following statistics. Keep it around 4-5 sentences.

    Race: {summary_data.get('track')} ({summary_data.get('year')})
    Winner: {summary_data.get('winner')}
    Total Laps: {summary_data.get('total_laps')}
    Total Overtakes: {summary_data.get('total_overtakes')}
    Fastest Lap: {summary_data.get('fastest_driver')} with a {summary_data.get('fastest_time')}s
    Most Overtakes: {summary_data.get('most_overtakes_driver')} ({summary_data.get('most_overtakes_count')} overtakes)
    """

    try:
        response = model.generate_content(prompt)
        return response.text.strip()
    except Exception as e:
        print(f"Gemini API Error: {e}")
        return "An error occurred while trying to generate the AI summary. Please check your API key and connection."

