// index.html が読み込むCSSとJSに、中身から作った番号（?v=…）を付ける。
// 中身が変わると番号も変わるので、ブラウザに残った古いファイルが使われない。
// CSS・JS・データを変えたら `node tools/stamp.js` を実行する。`--check` は付け直しが要るかを調べるだけ
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), file = path.join(root, 'index.html'), html = fs.readFileSync(file, 'utf8');
const out = html.replace(/(<script src="|<link rel="stylesheet" href="|data-detail=")([^":?]+)(\?v=\w+)?"/g, (_, tag, name) =>
  `${tag}${name}?v=${crypto.createHash('sha256').update(fs.readFileSync(path.join(root, name))).digest('hex').slice(0, 8)}"`);
if (process.argv.includes('--check')) { if (out !== html) { console.error('index.html の番号が古くなっています。node tools/stamp.js を実行してください'); process.exit(1); } }
else fs.writeFileSync(file, out);
