import { Fragment } from "react";

/** A fraction, with any mark that follows it, so a full stop never starts a line. */
const FRACTION = /(\d+ )?(\d+|\?)\/(\d+|\?)([.,:;?!।)”]*)/g;

export function Fraction({ whole, top, bottom }: { whole?: string; top: string; bottom: string }) {
  return (
    <span className="fraction" role="math" aria-label={`${whole ? `${whole} ` : ""}${top}/${bottom}`}>
      {whole && <span className="fraction-whole">{whole}</span>}
      <span className="fraction-stack"><span>{top}</span><span>{bottom}</span></span>
    </span>
  );
}

/** Any sentence, with its fractions written the way they are on paper. */
export function MathText({ children }: { children: string }) {
  const parts: React.ReactNode[] = [];
  let from = 0;
  for (const match of children.matchAll(FRACTION)) {
    parts.push(children.slice(from, match.index));
    parts.push(<span className="fraction-line"><Fraction whole={match[1]?.trim()} top={match[2]} bottom={match[3]} />{match[4]}</span>);
    from = match.index + match[0].length;
  }
  parts.push(children.slice(from));
  return <>{parts.map((part, index) => <Fragment key={index}>{part}</Fragment>)}</>;
}
