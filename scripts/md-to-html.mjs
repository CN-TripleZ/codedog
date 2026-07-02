// 将 architecture.md 转换为带 Mermaid 渲染的独立 HTML 文件
import { readFileSync, writeFileSync } from 'node:fs';

const md = readFileSync('docs/architecture.md', 'utf-8');

function mdToHtml(md) {
  const lines = md.split('\n');
  const html = [];
  let inCode = false;
  let codeLang = '';
  let codeBuffer = [];
  let inList = false;
  let listType = '';

  const closeList = () => {
    if (inList) {
      html.push(`</${listType}>`);
      inList = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.startsWith('```')) {
      if (!inCode) {
        closeList();
        inCode = true;
        codeLang = line.slice(3).trim();
        codeBuffer = [];
      } else {
        const code = codeBuffer.join('\n');
        if (codeLang === 'mermaid') {
          html.push(`<div class="mermaid">${code}</div>`);
        } else {
          const escaped = escapeHtml(code);
          html.push(`<pre class="code-block"><code class="language-${codeLang}">${escaped}</code></pre>`);
        }
        inCode = false;
        codeLang = '';
      }
      continue;
    }

    if (inCode) {
      codeBuffer.push(line);
      continue;
    }

    if (line.trim() === '') {
      closeList();
      continue;
    }

    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      closeList();
      const level = headingMatch[1].length;
      const text = inline(headingMatch[2]);
      const id = headingMatch[2].toLowerCase().replace(/[^\w\u4e00-\u9fa5]+/g, '-').replace(/^-|-$/g, '');
      html.push(`<h${level} id="${id}">${text}</h${level}>`);
      continue;
    }

    if (line === '---') {
      closeList();
      html.push('<hr>');
      continue;
    }

    if (line.startsWith('> ')) {
      closeList();
      html.push(`<blockquote>${inline(line.slice(2))}</blockquote>`);
      continue;
    }

    if (line.startsWith('|') && i + 1 < lines.length && lines[i + 1].startsWith('|')) {
      closeList();
      const tableLines = [];
      let j = i;
      while (j < lines.length && lines[j].startsWith('|')) {
        tableLines.push(lines[j]);
        j++;
      }
      i = j - 1;
      html.push(buildTable(tableLines));
      continue;
    }

    const ulMatch = line.match(/^[-*]\s+(.*)$/);
    if (ulMatch) {
      if (!inList || listType !== 'ul') {
        closeList();
        html.push('<ul>');
        inList = true;
        listType = 'ul';
      }
      html.push(`<li>${inline(ulMatch[1])}</li>`);
      continue;
    }

    const olMatch = line.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (!inList || listType !== 'ol') {
        closeList();
        html.push('<ol>');
        inList = true;
        listType = 'ol';
      }
      html.push(`<li>${inline(olMatch[1])}</li>`);
      continue;
    }

    closeList();
    html.push(`<p>${inline(line)}</p>`);
  }

  closeList();
  return html.join('\n');
}

function inline(text) {
  return text
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildTable(lines) {
  const rows = lines.map((l) => l.slice(1, -1).split('|').map((c) => c.trim()));
  const isSeparator = (row) => row.every((c) => /^[-:]+$/.test(c));
  let html = '<table>';
  let firstRow = true;
  for (const row of rows) {
    if (isSeparator(row)) continue;
    if (firstRow) {
      html += '<thead><tr>';
      for (const cell of row) html += `<th>${inline(cell)}</th>`;
      html += '</tr></thead><tbody>';
      firstRow = false;
    } else {
      html += '<tr>';
      for (const cell of row) html += `<td>${inline(cell)}</td>`;
      html += '</tr>';
    }
  }
  html += '</tbody></table>';
  return html;
}

const body = mdToHtml(md);

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>codedog 架构文档</title>
<script src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js"></script>
<style>
:root {
  --bg: #ffffff;
  --fg: #1f2328;
  --muted: #656d76;
  --accent: #0969da;
  --border: #d0d7de;
  --code-bg: #f6f8fa;
  --table-stripe: #f6f8fa;
  --blockquote-bg: #f6f8fa;
  --blockquote-border: #d0d7de;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0d1117;
    --fg: #e6edf3;
    --muted: #8b949e;
    --accent: #58a6ff;
    --border: #30363d;
    --code-bg: #161b22;
    --table-stripe: #161b22;
    --blockquote-bg: #161b22;
    --blockquote-border: #30363d;
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 0;
  background: var(--bg);
  color: var(--fg);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans SC", Helvetica, Arial, sans-serif;
  line-height: 1.7;
  font-size: 16px;
}
.container {
  max-width: 980px;
  margin: 0 auto;
  padding: 40px 24px 80px;
}
h1, h2, h3, h4, h5, h6 {
  margin-top: 32px;
  margin-bottom: 16px;
  font-weight: 600;
  line-height: 1.3;
}
h1 { font-size: 2em; border-bottom: 1px solid var(--border); padding-bottom: 8px; }
h2 { font-size: 1.5em; border-bottom: 1px solid var(--border); padding-bottom: 6px; }
h3 { font-size: 1.25em; }
h4 { font-size: 1em; }
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
code {
  font-family: "SF Mono", Monaco, "Cascadia Code", Consolas, monospace;
  font-size: 0.9em;
  background: var(--code-bg);
  padding: 2px 6px;
  border-radius: 4px;
}
.code-block {
  background: var(--code-bg);
  padding: 16px;
  border-radius: 8px;
  overflow-x: auto;
  border: 1px solid var(--border);
  margin: 16px 0;
}
.code-block code {
  background: none;
  padding: 0;
  font-size: 0.875em;
  line-height: 1.5;
}
pre { margin: 0; }
blockquote {
  margin: 16px 0;
  padding: 12px 16px;
  background: var(--blockquote-bg);
  border-left: 4px solid var(--blockquote-border);
  border-radius: 4px;
  color: var(--muted);
}
blockquote p { margin: 0; }
table {
  border-collapse: collapse;
  margin: 16px 0;
  width: 100%;
  display: block;
  overflow-x: auto;
}
th, td {
  border: 1px solid var(--border);
  padding: 8px 12px;
  text-align: left;
}
th { background: var(--code-bg); font-weight: 600; }
tbody tr:nth-child(even) { background: var(--table-stripe); }
hr {
  border: none;
  border-top: 1px solid var(--border);
  margin: 32px 0;
}
ul, ol { padding-left: 28px; }
li { margin: 4px 0; }
p { margin: 12px 0; }
.mermaid {
  margin: 24px 0;
  text-align: center;
  background: var(--code-bg);
  padding: 16px;
  border-radius: 8px;
  border: 1px solid var(--border);
}
.back-top {
  position: fixed;
  bottom: 24px;
  right: 24px;
  background: var(--accent);
  color: #fff;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
  font-size: 18px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.2);
  transition: opacity 0.2s;
}
.back-top:hover { text-decoration: none; opacity: 0.9; }
</style>
</head>
<body>
<a href="#" class="back-top" title="回到顶部">↑</a>
<div class="container">
${body}
</div>
<script>
mermaid.initialize({ startOnLoad: true, theme: 'default', securityLevel: 'loose' });
</script>
</body>
</html>`;

writeFileSync('docs/architecture.html', html);
console.log('Generated docs/architecture.html, size:', (html.length / 1024).toFixed(1), 'KB');
