import os
import glob
import cv2
import numpy as np
from PIL import Image
import pillow_avif

def process_image(filepath):
    # Load AVIF using PIL
    img = Image.open(filepath).convert("RGBA")
    arr = np.array(img)
    
    # We assume track is either opaque against transparent background, or drawn in a distinct color.
    # Let's extract the alpha channel if available.
    if arr.shape[2] == 4:
        mask = arr[:, :, 3] > 128
    else:
        # Convert to grayscale and threshold
        gray = cv2.cvtColor(arr, cv2.COLOR_RGBA2GRAY)
        mask = gray > 50
    
    mask = mask.astype(np.uint8) * 255
    
    # Find contours
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    
    if not contours:
        return None
        
    # Get the largest contour (likely the track)
    largest_contour = max(contours, key=cv2.contourArea)
    
    # Simplify contour
    epsilon = 0.005 * cv2.arcLength(largest_contour, True)
    approx = cv2.approxPolyDP(largest_contour, epsilon, True)
    
    # Normalize to 400x300 viewport, leaving a 20px margin
    pts = approx.reshape(-1, 2)
    min_x, min_y = pts.min(axis=0)
    max_x, max_y = pts.max(axis=0)
    
    width = max_x - min_x
    height = max_y - min_y
    if width == 0 or height == 0:
        return None
        
    scale = min(360 / width, 260 / height)
    
    waypoints = []
    for x, y in pts:
        nx = (x - min_x) * scale + 20 + (360 - width * scale) / 2
        ny = (y - min_y) * scale + 20 + (260 - height * scale) / 2
        waypoints.append(f"{{x:{nx:.1f},y:{ny:.1f}}}")
        
    return f"[{','.join(waypoints)}]"

def main():
    directory = r"frontend/src/assets/track_maps"
    files = glob.glob(os.path.join(directory, "*.avif"))
    
    results = {}
    for f in files:
        name = os.path.basename(f).split(".")[0]
        pts = process_image(f)
        if pts:
            results[name] = pts
            
    with open("extracted_waypoints.txt", "w") as out:
        for name, waypoints in results.items():
            out.write(f"// {name}\nwaypoints: {waypoints},\n\n")
            
    print(f"Extracted {len(results)} tracks.")

if __name__ == "__main__":
    main()
