import { SILENCE } from "@/utils/speech";
import { cn } from "@/lib/utils";

/**
 * The speaker's voice along the timer: one bar per slice of time, so pauses show up as gaps.
 * Sits on navy. `progress` (0 to 1) is the playhead; `played` dims what hasn't been played back yet.
 * `idle` keeps it slim until there is something to draw.
 */
export function VoiceRibbon({ bars, progress, idle, live, played }: {
  bars: number[]; progress: number; idle?: boolean; live?: boolean; played?: number | undefined;
}) {
  const head = Math.min(bars.length - 1, Math.floor(progress * bars.length));
  return (
    <div className={cn("flex items-center gap-px sm:gap-0.5", idle ? "h-6" : "h-20 sm:h-24")} aria-hidden="true">
      {bars.map((level, i) => {
        const spoken = progress > 0 && i <= head;
        return (
          <span key={i}
            className={cn("min-w-0 flex-1 rounded-full transition-[height] duration-100 ease-out",
              !spoken ? "bg-sidebar-border" : live && i === head ? "bg-gold"
                : played !== undefined && i / bars.length > played ? "bg-sidebar-foreground/45" : "bg-navy-foreground")}
            style={{ height: spoken && level > SILENCE ? `${Math.max(12, Math.sqrt(level) * 100)}%` : "3px" }} />
        );
      })}
    </div>
  );
}
