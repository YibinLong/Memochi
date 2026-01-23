// Skeleton loader components for loading states

interface SkeletonProps {
  className?: string;
  /** Animation style - pulse is subtle, wave is more visible */
  animation?: "pulse" | "wave";
}

/** Base skeleton component with customizable dimensions */
export function Skeleton({ className = "", animation = "pulse" }: SkeletonProps) {
  const animationClass = animation === "pulse" ? "animate-pulse" : "skeleton-wave";

  return (
    <div
      className={`bg-[var(--bg-tertiary)] rounded-[var(--radius-md)] ${animationClass} ${className}`}
      aria-hidden="true"
    />
  );
}

/** Text line skeleton */
interface SkeletonTextProps extends SkeletonProps {
  lines?: number;
  /** Width of each line as percentage (use array for varying widths) */
  width?: string | string[];
}

/** Internal skeleton component with style support */
function SkeletonLine({
  className = "",
  animation = "pulse",
  style,
}: SkeletonProps & { style?: React.CSSProperties }) {
  const animationClass = animation === "pulse" ? "animate-pulse" : "skeleton-wave";

  return (
    <div
      className={`bg-[var(--bg-tertiary)] rounded-[var(--radius-md)] ${animationClass} ${className}`}
      style={style}
      aria-hidden="true"
    />
  );
}

export function SkeletonText({
  lines = 1,
  width = "100%",
  className = "",
  animation = "pulse",
}: SkeletonTextProps) {
  const widths = Array.isArray(width) ? width : Array(lines).fill(width);

  return (
    <div className={`space-y-2 ${className}`} aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <SkeletonLine
          key={i}
          animation={animation}
          className="h-4"
          style={{ width: widths[i] || "100%" }}
        />
      ))}
    </div>
  );
}

/** Skeleton for a deck card in the dashboard */
export function SkeletonDeckCard() {
  return (
    <div className="deck-card" aria-hidden="true">
      <div className="flex items-center gap-3 flex-1">
        <Skeleton className="h-5 w-32" />
      </div>
      <div className="flex gap-3">
        <Skeleton className="h-5 w-8" />
        <Skeleton className="h-5 w-8" />
        <Skeleton className="h-5 w-8" />
      </div>
    </div>
  );
}

/** Skeleton for a card row in the browser */
export function SkeletonCardRow() {
  return (
    <div
      className="flex items-center h-10 px-4 gap-4 border-b border-[var(--border-primary)]"
      aria-hidden="true"
    >
      <Skeleton className="h-4 w-4 rounded-sm" />
      <Skeleton className="h-4 flex-1 max-w-[300px]" />
      <Skeleton className="h-4 w-20" />
      <Skeleton className="h-4 w-16" />
      <Skeleton className="h-4 w-12" />
      <Skeleton className="h-4 w-24" />
    </div>
  );
}

/** Skeleton for a stat card */
export function SkeletonStatCard() {
  return (
    <div className="stat-card" aria-hidden="true">
      <Skeleton className="h-3 w-20 mb-2" />
      <Skeleton className="h-8 w-16" />
    </div>
  );
}

/** Skeleton for a flashcard */
export function SkeletonFlashcard() {
  return (
    <div className="flashcard" aria-hidden="true">
      <Skeleton className="h-3 w-12 mb-4" />
      <div className="space-y-3">
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-6 w-1/2" />
      </div>
    </div>
  );
}

/** Full deck list skeleton */
interface SkeletonDeckListProps {
  count?: number;
}

export function SkeletonDeckList({ count = 5 }: SkeletonDeckListProps) {
  return (
    <div className="space-y-2" role="status" aria-label="Loading decks...">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonDeckCard key={i} />
      ))}
      <span className="sr-only">Loading decks...</span>
    </div>
  );
}

/** Full card list skeleton */
interface SkeletonCardListProps {
  count?: number;
}

export function SkeletonCardList({ count = 10 }: SkeletonCardListProps) {
  return (
    <div role="status" aria-label="Loading cards...">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCardRow key={i} />
      ))}
      <span className="sr-only">Loading cards...</span>
    </div>
  );
}

/** Stats grid skeleton */
export function SkeletonStatsGrid() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4" role="status" aria-label="Loading statistics...">
      {Array.from({ length: 4 }).map((_, i) => (
        <SkeletonStatCard key={i} />
      ))}
      <span className="sr-only">Loading statistics...</span>
    </div>
  );
}
