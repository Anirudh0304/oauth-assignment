/** The route from the guide page, small enough for a table. The text beside it says the same thing. */
export function MiniRoute({ open }: { open: number }) {
  const x = [8, 44, 80];
  const gate = open < 3 ? (open === 0 ? 8 : (x[open - 1] + x[open]) / 2) : null;
  const stops = open === 0 ? [28, 54, 80] : x;
  return (
    <svg className="mini-route" viewBox="0 0 90 20" width="90" height="20" aria-hidden="true">
      {open > 1 && <line x1={stops[0]} x2={stops[open - 1]} y1="10" y2="10" className="mini-open" />}
      {open < 3 && <line x1={open === 0 ? stops[0] : stops[open - 1]} x2={stops[2]} y1="10" y2="10" className="mini-beyond" />}
      {stops.map((cx, i) => <circle key={cx} cx={cx} cy="10" r="5.5" className={i < open ? "mini-stop" : "mini-stop mini-later"} />)}
      {gate !== null && (
        <g transform={`translate(${gate - 7} 3)`}>
          <rect width="14" height="14" rx="1.5" className="mini-gate" />
          <path d="M0 9 9 0h5L0 14zM7 14l7-7v5l-2 2z" className="mini-stripe" />
        </g>
      )}
    </svg>
  );
}
