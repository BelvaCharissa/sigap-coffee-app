// Konverter Markdown sederhana (judul, tabel, kode, daftar, kutipan, tautan, tebal) -> HTML siap cetak PDF.
const fs = require('fs');
const [src, out, judul] = process.argv.slice(2);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inl = (s) => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
const L = fs.readFileSync(src, 'utf8').replace(/\r/g, '').split('\n');
let h = '', i = 0;
while (i < L.length) {
  const l = L[i];
  if (l.startsWith('```')) {
    const lang = l.slice(3).trim(); const b = []; i++;
    while (i < L.length && !L[i].startsWith('```')) b.push(L[i++]);
    i++;
    if (lang === 'mermaid') { h += `<pre class="diagram">${esc(b.join('\n'))}</pre><p class="note">Diagram Mermaid (tampil sebagai gambar di GitHub).</p>`; continue; }
    h += `<pre><code>${esc(b.join('\n'))}</code></pre>`; continue;
  }
  if (/^#{1,6} /.test(l)) { const n = l.match(/^#+/)[0].length; h += `<h${n}>${inl(l.slice(n + 1))}</h${n}>`; i++; continue; }
  if (l.startsWith('|')) {
    const rows = []; while (i < L.length && L[i].startsWith('|')) rows.push(L[i++]);
    const cells = (r) => r.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
    h += '<table><thead><tr>' + cells(rows[0]).map((c) => `<th>${inl(c)}</th>`).join('') + '</tr></thead><tbody>';
    for (const r of rows.slice(2)) h += '<tr>' + cells(r).map((c) => `<td>${inl(c)}</td>`).join('') + '</tr>';
    h += '</tbody></table>'; continue;
  }
  if (l.startsWith('>')) { const b = []; while (i < L.length && L[i].startsWith('>')) b.push(L[i++].replace(/^> ?/, '')); h += `<blockquote>${inl(b.join(' '))}</blockquote>`; continue; }
  if (/^(\d+\.|-) /.test(l)) {
    const ol = /^\d+\./.test(l); const b = [];
    while (i < L.length && /^(\d+\.|-) /.test(L[i])) b.push(L[i++].replace(/^(\d+\.|-) /, ''));
    h += `<${ol ? 'ol' : 'ul'}>${b.map((x) => `<li>${inl(x)}</li>`).join('')}</${ol ? 'ol' : 'ul'}>`; continue;
  }
  if (/^---+$/.test(l)) { h += '<hr>'; i++; continue; }
  if (!l.trim()) { i++; continue; }
  const b = []; while (i < L.length && L[i].trim() && !/^(#|\||```|>|-{3}|\d+\. |- )/.test(L[i])) b.push(L[i++]);
  h += `<p>${inl(b.join(' '))}</p>`;
}
fs.writeFileSync(out, `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${judul}</title><style>
@page{size:A4;margin:16mm 14mm}body{font-family:"Segoe UI",Arial,sans-serif;font-size:10pt;color:#1d2b27;line-height:1.45}
h1{color:#14634e;font-size:20pt;margin:0 0 6px}h2{color:#14634e;font-size:14pt;border-bottom:2px solid #cfe7dd;padding-bottom:3px;margin-top:18px}h3{font-size:11.5pt;color:#1e7a5f}
table{border-collapse:collapse;width:100%;margin:6px 0 10px;font-size:8.6pt;page-break-inside:auto}th{background:#e6f4ee;text-align:left}th,td{border:1px solid #cfdcd6;padding:3px 5px;vertical-align:top}tr{page-break-inside:avoid}
code{font-family:Consolas,monospace;font-size:8.5pt;background:#f2f5f4;padding:0 2px;border-radius:2px}pre{background:#f2f5f4;padding:7px;border-radius:4px;font-size:8pt;white-space:pre-wrap;page-break-inside:avoid}pre code{background:none}
pre.diagram{font-size:7pt;color:#456}.note{font-size:8pt;color:#678;margin-top:-4px}blockquote{border-left:3px solid #2aa37c;margin:6px 0;padding:2px 10px;color:#35514a}a{color:#14634e}hr{border:0;border-top:1px solid #dde}
</style></head><body>${h}</body></html>`);
