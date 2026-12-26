import type { EarnedBadge } from "@/lib/quests/badges";

export const BadgeList = ({ badges }: { badges: EarnedBadge[] }) => (
  <ul className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
    {badges.map((badge) => (
      <li key={badge.id} className="flex items-center gap-4">
        <span
          aria-hidden
          className={`grid size-16 shrink-0 place-items-center rounded-full border-2 border-ink font-display text-xl font-semibold ${
            badge.earned ? "bg-ink text-white" : "border-dashed bg-white"
          }`}
        >
          {badge.sign}
        </span>
        <div>
          <h3 className="text-xl font-bold">{badge.name}</h3>
          <p className="text-soft">{badge.how}</p>
          <p className={badge.earned ? "sr-only" : "font-bold"}>{badge.earned ? "Earned" : `${badge.done} of ${badge.target}`}</p>
        </div>
      </li>
    ))}
  </ul>
);
