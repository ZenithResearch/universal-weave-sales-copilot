import type { ReactNode } from "react";
function inline(text: string): ReactNode[] {
  return text
    .split(
      /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s)]+)/g,
    )
    .map((part, i) => {
      const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part);
      if (link)
        return (
          <a key={i} href={link[2]} target="_blank" rel="noreferrer">
            {link[1]} ↗
          </a>
        );
      if (part.startsWith("**"))
        return <strong key={i}>{part.slice(2, -2)}</strong>;
      if (part.startsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
      return /^https?:/.test(part) ? (
        <a key={i} href={part} target="_blank" rel="noreferrer">
          {part} ↗
        </a>
      ) : (
        part
      );
    });
}
/** Render a bounded Markdown subset as React text. No raw HTML or executable links. */
export function SalesRichText({ text }: { text: string }) {
  const lines = text.split("\n"),
    blocks: ReactNode[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!line.trim()) continue;
    if (line.startsWith("```")) {
      const code: string[] = [];
      while (++i < lines.length && !lines[i]!.startsWith("```"))
        code.push(lines[i]!);
      blocks.push(<pre key={i}>{code.join("\n")}</pre>);
      continue;
    }
    if (/^#{1,4} /.test(line)) {
      blocks.push(<h3 key={i}>{inline(line.replace(/^#+ /, ""))}</h3>);
      continue;
    }
    if (line.startsWith("|") && lines[i + 1]?.match(/^\|[\s:|-]+\|$/)) {
      const cells = (s: string) =>
          s
            .replace(/^\||\|$/g, "")
            .split("|")
            .map((s) => s.trim()),
        header = cells(line),
        rows: string[][] = [];
      i++;
      while (lines[i + 1]?.startsWith("|")) rows.push(cells(lines[++i]!));
      blocks.push(
        <div className="rw-table-wrap" key={i}>
          <table>
            <thead>
              <tr>
                {header.map((h, j) => (
                  <th key={j}>{inline(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, j) => (
                <tr key={j}>
                  {r.map((v, k) => (
                    <td key={k}>{inline(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^[-*] /.test(line)) {
      const items = [line.slice(2)];
      while (/^[-*] /.test(lines[i + 1] ?? ""))
        items.push(lines[++i]!.slice(2));
      blocks.push(
        <ul key={i}>
          {items.map((s, j) => (
            <li key={j}>{inline(s)}</li>
          ))}
        </ul>,
      );
      continue;
    }
    if (/^\d+\. /.test(line)) {
      const items = [line.replace(/^\d+\. /, "")];
      while (/^\d+\. /.test(lines[i + 1] ?? ""))
        items.push(lines[++i]!.replace(/^\d+\. /, ""));
      blocks.push(
        <ol key={i}>
          {items.map((s, j) => (
            <li key={j}>{inline(s)}</li>
          ))}
        </ol>,
      );
      continue;
    }
    blocks.push(<p key={i}>{inline(line)}</p>);
  }
  return <article className="rw-reader">{blocks}</article>;
}
