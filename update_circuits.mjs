import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const circuitsPath = path.join(__dirname, 'frontend/src/data/circuits.js');
const svgsDir = path.join(__dirname, 'temp_f1_svgs/circuits/detailed/white');

const map = {
  'bahrain-grand-prix': 'bahrain-1.svg',
  'saudi-arabian-grand-prix': 'jeddah-1.svg',
  'australian-grand-prix': 'melbourne-2.svg',
  'japanese-grand-prix': 'suzuka-2.svg',
  'chinese-grand-prix': 'shanghai-1.svg',
  'miami-grand-prix': 'miami-1.svg',
  'monaco-grand-prix': 'monaco-6.svg',
  'canadian-grand-prix': 'montreal-6.svg',
  'spanish-grand-prix-barcelona': 'catalunya-6.svg',
  'spanish-grand-prix-madrid': 'madring-1.svg',
  'austrian-grand-prix': 'spielberg-3.svg',
  'british-grand-prix': 'silverstone-8.svg',
  'hungarian-grand-prix': 'hungaroring-3.svg',
  'belgian-grand-prix': 'spa-francorchamps-4.svg',
  'dutch-grand-prix': 'zandvoort-5.svg',
  'italian-grand-prix': 'monza-7.svg',
  'azerbaijan-grand-prix': 'baku-1.svg',
  'singapore-grand-prix': 'marina-bay-4.svg',
  'united-states-grand-prix': 'austin-1.svg',
  'mexico-city-grand-prix': 'mexico-city-3.svg',
  'sao-paulo-grand-prix': 'interlagos-2.svg',
  'las-vegas-grand-prix': 'las-vegas-1.svg',
  'qatar-grand-prix': 'lusail-1.svg',
  'abu-dhabi-grand-prix': 'yas-marina-2.svg'
};

let content = fs.readFileSync(circuitsPath, 'utf8');

// We need to clean up previously injected trackPath: "..." to avoid duplicates
// Using a regex to remove any existing trackPath lines before we add the new ones
content = content.replace(/\s*trackPath:\s*".*?",/g, '');
content = content.replace(/\s*svgPaths:\s*\[.*?\],/gs, '');

for (const [id, svgFile] of Object.entries(map)) {
  const svgPath = path.join(svgsDir, svgFile);
  if (!fs.existsSync(svgPath)) {
    console.log("Missing SVG for", id, ":", svgFile);
    continue;
  }
  
  const svgContent = fs.readFileSync(svgPath, 'utf8');
  
  // Extract all paths with their attributes
  const paths = [];
  const regex = /<path([^>]+)>/g;
  let match;
  while ((match = regex.exec(svgContent)) !== null) {
    const attrStr = match[1];
    
    // Extract d, style, transform
    const dMatch = attrStr.match(/d="([^"]+)"/);
    const styleMatch = attrStr.match(/style="([^"]+)"/);
    const transformMatch = attrStr.match(/transform="([^"]+)"/);
    
    if (dMatch) {
      paths.push({
        d: dMatch[1],
        style: styleMatch ? styleMatch[1] : '',
        transform: transformMatch ? transformMatch[1] : ''
      });
    }
  }
  
  if (paths.length > 0) {
    const pathsJson = JSON.stringify(paths);
    const insertPoint = `id: '${id}',`;
    if (content.includes(insertPoint)) {
      content = content.replace(insertPoint, `${insertPoint} svgPaths: ${pathsJson},`);
      console.log("Added svgPaths for", id);
    }
  }
}

fs.writeFileSync(circuitsPath, content, 'utf8');
console.log("Done updating circuits.js with svgPaths");
