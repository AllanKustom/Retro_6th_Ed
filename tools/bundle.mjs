// Builds retro-viewer.html: one standalone file that works by double-click (no server, no install).
import fs from 'node:fs';
const order = ['import/javaSer', 'import/zip', 'engine/tables', 'engine/dice', 'engine/fire', 'engine/closecombat', 'engine/elr', 'import/boardMap', 'import/mergeBoards', 'import/vmodParse', 'import/catalog', 'scenario/force', 'scenario/unitValues', 'scenario/scenarios', 'scenario/validate', 'scenario/layout', 'game/types', 'game/rules', 'game/mapApi', 'game/game', 'web/main'];
let code = '';
for (const m of order) {
  let s = fs.readFileSync(`dist/src/${m}.js`, 'utf8');
  s = s.replace(/^import .*?;\s*$/gm, '').replace(/^export (?=(async |function|const|class|let))/gm, '').replace(/^export \{[^}]*\};?\s*$/gm, '');
  code += `\n// ---- ${m} ----\n` + s;
}
let html = fs.readFileSync('index.html', 'utf8');
html = html.replace(/<script type="module" src="[^"]*"><\/script>/, () => `<script>\n(() => {\n${code}\n})();\n</script>`);
fs.writeFileSync('retro-viewer.html', html);
console.log('wrote retro-viewer.html', (html.length / 1024).toFixed(0) + ' KB');
