import { useAuiState } from '@assistant-ui/react';
import { Globe } from 'lucide-react';

const SOURCE_LIMIT = 12;

interface ShownSource {
  url: string;
  title: string;
  host: string;
}

function readHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function listShownSources(parts: readonly { type: string }[]): ShownSource[] {
  const seen = new Set<string>();
  const sources: ShownSource[] = [];
  for (const part of parts) {
    if (part.type !== 'source') continue;
    const source = part as { type: 'source'; sourceType: string; url?: string; title?: string };
    if (source.sourceType !== 'url' || !source.url) continue;
    const host = readHost(source.url);
    if (seen.has(host)) continue;
    seen.add(host);
    sources.push({ url: source.url, title: source.title?.trim() || host, host });
  }
  return sources.slice(0, SOURCE_LIMIT);
}

export const MessageSources = () => {
  const parts = useAuiState((state) => state.message.parts);
  const sources = listShownSources(parts);
  if (sources.length === 0) return null;
  return (
    <ul className="chat-sources" aria-label="Sources">
      {sources.map((source) => (
        <li key={source.url}>
          <a className="chat-source" href={source.url} target="_blank" rel="noreferrer" data-tooltip={source.title}>
            <Globe size={12} aria-hidden />
            <span>{source.host}</span>
          </a>
        </li>
      ))}
    </ul>
  );
};
