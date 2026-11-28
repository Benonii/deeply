import type { ReactNode } from 'react';

const KEYWORDS =
  /\b(import|from|export|const|let|var|async|await|return|function|if|else|for|of|in|new|throw|try|catch|default|type|interface|extends|as|while|break|continue|null|undefined|true|false|typeof)\b/;
const RUST_KW =
  /\b(fn|pub|impl|struct|enum|match|let|mut|self|Self|use|mod|async|await|where|trait|crate|super|dyn|move|ref|loop|unsafe|const|static|type|return|if|else|for|in|while|break|continue|true|false|Some|None|Ok|Err)\b/;
export function highlight(code: string, lang = 'ts'): ReactNode[] {
  const keywords = lang === 'rust' ? RUST_KW : KEYWORDS;
  const pattern =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(`(?:\\.|[^`])*`|"(?:\\.|[^"])*"|'(?:\\.|[^'])*')|\b(\d[\d_.]*)\b|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)/g;
  const out: ReactNode[] = [];
  let last = 0;
  let keyCounter = 0;
  const isKeyword = (token: string) => token.match(keywords)?.[0] === token;
  for (const match of code.matchAll(pattern)) {
    if (match.index > last) out.push(code.slice(last, match.index));
    const [token, comment, stringLiteral, numberLiteral, functionName, id] = match;
    if (comment)
      out.push(
        <span key={keyCounter++} className="tk-com">
          {token}
        </span>
      );
    else if (stringLiteral)
      out.push(
        <span key={keyCounter++} className="tk-str">
          {token}
        </span>
      );
    else if (numberLiteral)
      out.push(
        <span key={keyCounter++} className="tk-num">
          {token}
        </span>
      );
    else if (functionName)
      out.push(
        <span key={keyCounter++} className={isKeyword(token) ? 'tk-kw' : 'tk-fn'}>
          {token}
        </span>
      );
    else if (id)
      out.push(
        isKeyword(token) ? (
          <span key={keyCounter++} className="tk-kw">
            {token}
          </span>
        ) : /^(ctx|db|v|api|internal)$/.test(token) ? (
          <span key={keyCounter++} className="tk-ctx">
            {token}
          </span>
        ) : (
          token
        )
      );
    last = match.index + token.length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}
