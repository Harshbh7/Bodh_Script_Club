const fs = require('fs');
const filePath = 'src/pages/Admin.jsx';
let lines = fs.readFileSync(filePath, 'utf8').split('\n');

const fixes = {
  600: 'RefreshCw',
  739: 'Download',
  848: 'CheckCircle',
  878: 'XCircle',
  907: 'Trash2',
  920: 'Eye',
  1149: 'CheckCircle',
  1175: 'XCircle',
  1201: 'Trash2',
  1212: 'Eye',
  1568: 'Eye',
  1579: 'Trash2',
  1674: 'Download',
  1684: 'Download',
  2176: 'CheckCircle',
  2189: 'XCircle',
  2214: 'Trash2',
  2439: 'Eye',
  2450: 'Trash2',
  2527: 'Download'
};

let fixesApplied = 0;
for (const [line, icon] of Object.entries(fixes)) {
  const lineNum = parseInt(line) - 1; // 0-indexed
  if (lines[lineNum] && lines[lineNum].includes('< size={20}')) {
    lines[lineNum] = lines[lineNum].replace(/<\s*size=\{20\}/g, `<${icon} size={20}`);
    fixesApplied++;
  }
}

fs.writeFileSync(filePath, lines.join('\n'));
console.log(`Fixes applied successfully! Count: ${fixesApplied}`);
