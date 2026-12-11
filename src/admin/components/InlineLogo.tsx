/**
 * A partner logo drawn inline from its SVG file's text (imported with ?raw), not as an <img>: inline, the SVG's
 * var(--color-main) follows the partner's colour (an <img> can't see the page's CSS).
 * `alt` names it for screen readers; leave it out where the logo is decoration (e.g. inside a link that has its own label).
 * The SVG files are our own (assets/), never user input.
 */
export function InlineLogo({ svg, alt, className }: { svg: string; alt?: string; className?: string }) {
  return alt
    ? <span className={className} role="img" aria-label={alt} dangerouslySetInnerHTML={{ __html: svg }} />
    : <span className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}
