import type { WindowPhase } from "@/lib/domain/schedule";

type BadgePhase = WindowPhase | "not_listed";

const STYLES: Record<BadgePhase, { className: string; label: string }> = {
  upcoming: {
    className: "border-teal/20 bg-teal-soft text-teal",
    label: "Yaklaşıyor",
  },
  open: {
    className: "border-accent/25 bg-accent-soft text-accent-dark",
    label: "Pencere açık",
  },
  passed: {
    className: "border-line-strong bg-paper-deep text-muted",
    label: "Geçmiş",
  },
  not_listed: {
    className: "border-gold/25 bg-gold-soft text-gold",
    label: "Listede yok",
  },
};

export function PhaseBadge({
  phase,
  label,
  className = "",
}: {
  phase: BadgePhase;
  label?: string;
  className?: string;
}) {
  const style = STYLES[phase];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] ${style.className} ${className}`}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {label ?? style.label}
    </span>
  );
}
