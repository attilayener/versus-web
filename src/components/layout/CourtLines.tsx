/**
 * A badminton court seen from above, drawn to scale in centimetres
 * (6.10 m × 13.40 m, 40 mm lines): boundary, singles sidelines, short and
 * long service lines, centre lines and the net.
 */
export function CourtLines({ className }: { className?: string }) {
  const W = 610
  const L = 1340
  const net = L / 2
  const singles = 46
  const shortService = 198
  const doublesLong = 76

  return (
    <svg
      viewBox={`0 0 ${W} ${L}`}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={4}
      aria-hidden="true"
      focusable="false"
    >
      <rect x={2} y={2} width={W - 4} height={L - 4} />
      <line x1={singles} y1={0} x2={singles} y2={L} />
      <line x1={W - singles} y1={0} x2={W - singles} y2={L} />
      <line x1={0} y1={doublesLong} x2={W} y2={doublesLong} />
      <line x1={0} y1={L - doublesLong} x2={W} y2={L - doublesLong} />
      <line x1={0} y1={net - shortService} x2={W} y2={net - shortService} />
      <line x1={0} y1={net + shortService} x2={W} y2={net + shortService} />
      <line x1={W / 2} y1={0} x2={W / 2} y2={net - shortService} />
      <line x1={W / 2} y1={net + shortService} x2={W / 2} y2={L} />
      <line x1={-20} y1={net} x2={W + 20} y2={net} strokeWidth={10} strokeDasharray="2 14" />
    </svg>
  )
}
