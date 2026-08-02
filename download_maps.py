import os
import urllib.request
import ssl
import certifi

context = ssl.create_default_context(cafile=certifi.where())

tracks = {
    'bahrain-grand-prix': 'Bahrain',
    'saudi-arabian-grand-prix': 'Saudi_Arabia',
    'australian-grand-prix': 'Australia',
    'azerbaijan-grand-prix': 'Baku',
    'miami-grand-prix': 'Miami',
    'emilia-romagna-grand-prix': 'Emilia_Romagna',
    'monaco-grand-prix': 'Monaco',
    'spanish-grand-prix': 'Spain',
    'canadian-grand-prix': 'Canada',
    'austrian-grand-prix': 'Austria',
    'british-grand-prix': 'Great_Britain',
    'hungarian-grand-prix': 'Hungary',
    'belgian-grand-prix': 'Belgium',
    'dutch-grand-prix': 'Netherlands',
    'italian-grand-prix': 'Italy',
    'singapore-grand-prix': 'Singapore',
    'japanese-grand-prix': 'Japan',
    'qatar-grand-prix': 'Qatar',
    'united-states-grand-prix': 'USA',
    'mexico-city-grand-prix': 'Mexico',
    'sao-paulo-grand-prix': 'Brazil',
    'las-vegas-grand-prix': 'Las_Vegas',
    'abu-dhabi-grand-prix': 'Abu_Dhabi',
    'chinese-grand-prix': 'China'
}

os.makedirs('frontend/public/maps', exist_ok=True)

for id, name in tracks.items():
    url = f'https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Circuit%20maps%2016x9/{name}_Circuit.png'
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, context=context) as response, open(f'frontend/public/maps/{id}.png', 'wb') as out_file:
            data = response.read()
            out_file.write(data)
        print(f'Downloaded {id}')
    except Exception as e:
        print(f'Failed {id} ({name}): {e}')
