export function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function imageTag(alt, src) {
  if (!/^(https?:\/\/[^\s"'<>\\]+|[\w./~-]+)$/.test(src)) return "";
  return `<img src="${src}" alt="${alt}">`;
}

function inline(value) {
  return value.split(/(\$\$[^$\n]+\$\$|\$[^$\n]+\$)/).map((part) => {
    if (part.startsWith("$$") && part.endsWith("$$")) {
      return `<span class="math" data-display="true">${escapeHtml(part.slice(2, -2))}</span>`;
    }
    if (part.startsWith("$") && part.endsWith("$")) {
      return `<span class="math">${escapeHtml(part.slice(1, -1))}</span>`;
    }
    return escapeHtml(part)
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (match, alt, src) => imageTag(alt, src) || match)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
  }).join("");
}

export function typeset(root) {
  if (!window.katex) return;
  root.querySelectorAll(".math").forEach((node) => {
    const tex = node.textContent;
    katex.render(tex, node, {
      throwOnError: false,
      displayMode: node.dataset.display === "true",
    });
  });
}

export function renderMarkdown(markdown, options = {}) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let html = "";
  let inList = false;
  let mathLines = null;
  let skippedTitle = false;

  function closeList() {
    if (inList) {
      html += "</ul>";
      inList = false;
    }
  }

  function closeMath() {
    if (mathLines) {
      html += `<div class="math" data-display="true">${escapeHtml(mathLines.join("\n"))}</div>`;
      mathLines = null;
    }
  }

  lines.forEach((line) => {
    if (mathLines) {
      if (line.trim() === "$$") closeMath();
      else mathLines.push(line);
      return;
    }

    if (line.trim() === "$$") {
      closeList();
      mathLines = [];
      return;
    }

    const display = line.match(/^\$\$(.+)\$\$$/);
    const image = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    const heading = line.match(/^(#{1,3}) (.*)$/);
    const item = line.match(/^- \[[ xX]\] (.*)$/) || line.match(/^- (.*)$/);

    if (display) {
      closeList();
      html += `<div class="math" data-display="true">${escapeHtml(display[1])}</div>`;
    } else if (image) {
      closeList();
      const tag = imageTag(escapeHtml(image[1]), image[2]);
      html += tag ? `<p>${tag}</p>` : `<p>${inline(line)}</p>`;
    } else if (heading) {
      closeList();
      if (options.skipTitle && !skippedTitle && heading[1].length === 1) {
        skippedTitle = true;
        return;
      }
      const level = heading[1].length + 1;
      html += `<h${level}>${inline(heading[2])}</h${level}>`;
    } else if (item) {
      if (!inList) {
        html += "<ul>";
        inList = true;
      }
      html += `<li>${inline(item[1])}</li>`;
    } else if (line.trim() === "") {
      closeList();
    } else {
      closeList();
      html += `<p>${inline(line)}</p>`;
    }
  });

  closeMath();
  closeList();
  return html;
}

function formatIsoDate(iso) {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = months[Number(match[2]) - 1];
  const day = Number(match[3]);
  if (!month || day < 1 || day > 31) return "";
  return `${day} ${month} ${match[1]}`;
}

function titleFromFile(file) {
  const slug = file
    .replace(/\.md$/, "")
    .replace(/^\d{4}-\d{2}-\d{2}-/, "")
    .replace(/[_-]+/g, " ")
    .trim();
  if (!slug) return file.replace(/\.md$/, "");
  return slug.charAt(0).toUpperCase() + slug.slice(1);
}

export function safeNoteFile(value) {
  if (!value || value === "template.md" || !/^[\w.-]+\.md$/.test(value)) return "";
  return value;
}

export function readMeta(file, markdown) {
  const heading = markdown.match(/^# (.+)$/m);
  const fileDate = (file.match(/^(\d{4}-\d{2}-\d{2})/) || [null, ""])[1];
  const title = (heading && heading[1].trim()) || titleFromFile(file);
  return {
    file,
    title,
    date: formatIsoDate(fileDate),
    sort: fileDate || "0000-00-00",
  };
}
