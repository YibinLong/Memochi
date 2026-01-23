// Stat card component with label, value, and optional trend indicator

interface StatCardProps {
  label: string;
  value: number | string;
  subtitle?: string;
  trend?: string;
  icon?: React.ReactNode;
}

export function StatCard({ label, value, subtitle, trend, icon }: StatCardProps) {
  return (
    <div className="stat-card">
      <div className="flex items-start justify-between mb-2">
        <span className="stat-card-label">{label}</span>
        {icon && (
          <span className="text-[var(--text-tertiary)]">{icon}</span>
        )}
      </div>
      <div className="flex items-baseline gap-2">
        <span className="stat-card-value">{value}</span>
        {subtitle && (
          <span className="text-body-sm text-[var(--text-tertiary)]">{subtitle}</span>
        )}
      </div>
      {trend && (
        <span className="inline-block mt-2 px-2 py-0.5 text-caption font-medium rounded-full bg-[var(--success-bg)] text-[var(--success)]">
          {trend}
        </span>
      )}
    </div>
  );
}
