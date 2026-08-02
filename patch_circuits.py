import re

def main():
    # Read waypoints
    waypoints_data = {}
    with open('extracted_waypoints.txt', 'r') as f:
        content = f.read()
        blocks = content.split('//')
        for b in blocks:
            if not b.strip(): continue
            lines = b.strip().split('\n')
            name = lines[0].strip()
            wp_line = lines[1].replace('waypoints: ', '').strip()
            if wp_line.endswith(','):
                wp_line = wp_line[:-1]
            waypoints_data[name] = wp_line
            
    # Read circuits.js
    circuit_file = r'frontend/src/data/circuits.js'
    with open(circuit_file, 'r', encoding='utf-8') as f:
        js_content = f.read()
        
    # Mapping image name to extracted name (e.g. 'australia.avif' -> 'australia')
    # Let's find each track block and replace its waypoints array or genericWaypoints reference.
    
    # regex to find image: 'name.avif'
    # then we replace the waypoints: [...] or waypoints: genericWaypoints in the same block.
    
    new_content = js_content
    for track_key, wp in waypoints_data.items():
        image_str = f"image: '{track_key}.avif'"
        # We need to find the block for this circuit.
        # Find where the image is declared.
        idx = new_content.find(image_str)
        if idx != -1:
            # Look forward for waypoints: 
            wp_idx = new_content.find('waypoints:', idx)
            if wp_idx != -1:
                # Find the end of the waypoints declaration (either a ']' or genericWaypoints)
                # It usually ends at the line break or before the next closing brace
                end_idx = new_content.find('\n', wp_idx)
                if end_idx != -1:
                    old_wp = new_content[wp_idx:end_idx]
                    new_wp = f"waypoints: {wp}"
                    new_content = new_content[:wp_idx] + new_wp + new_content[end_idx:]
                    print(f"Patched {track_key}")
                else:
                    print(f"Could not find end of waypoints for {track_key}")
            else:
                print(f"Could not find waypoints: for {track_key}")
        else:
            print(f"Could not find {image_str}")
            
    with open(circuit_file, 'w', encoding='utf-8') as f:
        f.write(new_content)

if __name__ == '__main__':
    main()
