import type { ReactNode } from "react";

interface RichTextProps {
  text: string;
  onImageClick?: (src: string, alt: string) => void;
  className?: string;
}

function renderInline(line: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let partIdx = 0;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${partIdx}`} className="font-semibold text-[var(--ink)]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${partIdx}`}
          className="font-num rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[0.9em]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    }
    lastIndex = pattern.lastIndex;
    partIdx += 1;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes;
}

export function RichText({ text, onImageClick, className = "" }: RichTextProps) {
  if (!text.trim()) return null;

  const lines = text.split("\n");
  const blocks: ReactNode[] = [];
  let idx = 0;

  while (idx < lines.length) {
    const raw = lines[idx] ?? "";
    const trimmed = raw.trim();

    if (!trimmed) {
      idx += 1;
      continue;
    }

    if (trimmed === "---") {
      blocks.push(<hr key={`hr-${idx}`} className="my-4 border-t border-[var(--line)]" />);
      idx += 1;
      continue;
    }

    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      const alt = imgMatch[1] ?? "Gambar soal";
      const src = imgMatch[2] ?? "";
      blocks.push(
        <figure key={`img-${idx}`} className="my-3">
          <button
            type="button"
            onClick={() => onImageClick?.(src, alt)}
            className="block max-w-full overflow-hidden rounded-md border border-[var(--line)] bg-[var(--media-bg)] p-1 transition-colors hover:border-[var(--line-strong)]"
            title="Klik untuk memperbesar gambar"
          >
            <img
              src={src}
              alt={alt}
              className="max-h-[420px] w-auto max-w-full object-contain"
              loading="lazy"
            />
          </button>
        </figure>,
      );
      idx += 1;
      continue;
    }

    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      const rows: string[][] = [];
      while (idx < lines.length) {
        const cur = (lines[idx] ?? "").trim();
        if (!(cur.startsWith("|") && cur.endsWith("|"))) break;
        if (!/^\|[\s:|-]+\|$/.test(cur)) {
          rows.push(cur.slice(1, -1).split("|").map((c) => c.trim()));
        }
        idx += 1;
      }
      const [head, ...body] = rows;
      blocks.push(
        <div key={`tbl-${idx}`} className="my-3 max-w-full overflow-x-auto">
          <table className="font-num border-collapse text-sm">
            <thead>
              <tr>
                {(head ?? []).map((cell, c) => (
                  <th key={c} className="border border-[var(--line)] bg-[var(--surface-muted)] px-3 py-1.5 text-left font-semibold">
                    {renderInline(cell, `th-${idx}-${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} className="border border-[var(--line)] px-3 py-1.5">
                      {renderInline(cell, `td-${idx}-${r}-${c}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (/^\d+[.)]\s/.test(trimmed)) {
      const items: string[] = [];
      while (idx < lines.length) {
        const cur = (lines[idx] ?? "").trim();
        if (!/^\d+[.)]\s/.test(cur)) break;
        items.push(cur.replace(/^\d+[.)]\s/, ""));
        idx += 1;
      }
      blocks.push(
        <ol key={`ol-${idx}`} className="my-2 list-decimal space-y-1.5 pl-6">
          {items.map((item, i) => (
            <li key={`oli-${idx}-${i}`} className="leading-relaxed">
              {renderInline(item, `ol-${idx}-${i}`)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      const items: string[] = [];
      while (idx < lines.length) {
        const cur = (lines[idx] ?? "").trim();
        if (cur.startsWith("- ") || cur.startsWith("* ")) {
          items.push(cur.slice(2));
          idx += 1;
        } else {
          break;
        }
      }
      blocks.push(
        <ul key={`ul-${idx}`} className="my-2 list-disc space-y-1.5 pl-5">
          {items.map((item, i) => (
            <li key={`li-${idx}-${i}`} className="leading-relaxed">
              {renderInline(item, `ul-${idx}-${i}`)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    const imgInlineRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
    if (imgInlineRegex.test(trimmed)) {
      const parts: ReactNode[] = [];
      let last = 0;
      let m: RegExpExecArray | null;
      imgInlineRegex.lastIndex = 0;
      let pIdx = 0;
      while ((m = imgInlineRegex.exec(trimmed)) !== null) {
        if (m.index > last) {
          parts.push(renderInline(trimmed.slice(last, m.index), `mix-${idx}-${pIdx}`));
        }
        const alt = m[1] ?? "Gambar";
        const src = m[2] ?? "";
        parts.push(
          <button
            key={`mix-img-${idx}-${pIdx}`}
            type="button"
            onClick={() => onImageClick?.(src, alt)}
            className="my-2 block max-w-full overflow-hidden rounded-md border border-[var(--line)] bg-[var(--media-bg)] p-1 hover:border-[var(--line-strong)]"
          >
            <img src={src} alt={alt} className="max-h-[420px] w-auto max-w-full object-contain" />
          </button>,
        );
        last = imgInlineRegex.lastIndex;
        pIdx += 1;
      }
      if (last < trimmed.length) {
        parts.push(renderInline(trimmed.slice(last), `mix-${idx}-end`));
      }
      blocks.push(
        <div key={`p-mix-${idx}`} className="my-2 leading-relaxed">
          {parts}
        </div>,
      );
      idx += 1;
      continue;
    }

    blocks.push(
      <p key={`p-${idx}`} className="my-2 leading-relaxed">
        {renderInline(trimmed, `p-${idx}`)}
      </p>,
    );
    idx += 1;
  }

  return <div className={className}>{blocks}</div>;
}
