import { Checkbox } from "@/components/ui/checkbox";

/** Never ticked for them: saying yes has to be the founder's own choice. */
export function NewsOptIn({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="mt-4 flex cursor-pointer items-start gap-3 px-2 text-sm leading-relaxed text-muted-foreground">
      <Checkbox className="mt-0.5 size-5 rounded-md" checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      <span><span className="font-medium text-foreground">Email me news from StartupBar.</span> Features, offers and founder stories, now and then. Optional, and you can stop anytime.</span>
    </label>
  );
}
