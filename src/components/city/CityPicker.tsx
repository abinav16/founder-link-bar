import { useState } from "react";
import { Building2, Check, ChevronDown } from "lucide-react";
import { StartupFavicon } from "@/components/StartupFavicon";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { StartupCard } from "@/lib/network-dashboard.functions";

const hostOf = (url: string | null) => (url ?? "").replace(/^https?:\/\/(www\.)?/i, "").split(/[/?#]/)[0];

/** Plain text match: names that start with the search first, then words, then anywhere in the name or domain. */
const rank = (_id: string, search: string, keywords: string[] = []) => {
  const q = search.trim().toLowerCase();
  if (!q) return 1;
  const [name = "", host = ""] = keywords.map((k) => k.toLowerCase());
  if (name.startsWith(q)) return 1;
  if (name.includes(` ${q}`)) return 0.8;
  if (name.includes(q)) return 0.6;
  return host.includes(q) ? 0.4 : 0;
};

/** Find a tower: searchable list of every live startup with its logo. `null` is the whole city. */
export function CityPicker({ startups, selectedId, onSelect }: { startups: StartupCard[]; selectedId: string | null; onSelect: (id: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const selected = startups.find((s) => s.id === selectedId) ?? null;
  const pick = (id: string | null) => { onSelect(id); setOpen(false); };

  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button variant="ghost" className="city-picker" aria-label={`Find a startup. Showing ${selected?.name ?? "whole city"}`}>
        {selected && <StartupFavicon url={selected.website_url} logoUrl={selected.logo_url} name={selected.name} size={20} className="shrink-0 rounded-[5px]" />}
        <span>{selected?.name ?? "Whole city"}</span>
        <ChevronDown />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" sideOffset={12} collisionPadding={16} className="city-menu">
      <Command filter={rank}>
        <CommandInput placeholder="Search startups" aria-label="Search startups" />
        <CommandList>
          <CommandEmpty>No live startup matches that.</CommandEmpty>
          <CommandItem value="city" keywords={["Whole city"]} onSelect={() => pick(null)}>
            <span className="city-menu-all"><Building2 /></span><span className="city-menu-name">Whole city</span>{!selected && <Check />}
          </CommandItem>
          {startups.map((s) => <CommandItem key={s.id} value={s.id} keywords={[s.name, hostOf(s.website_url)]} onSelect={() => pick(s.id)}>
            <StartupFavicon url={s.website_url} logoUrl={s.logo_url} name={s.name} size={28} className="shrink-0 rounded-[7px]" /><span className="city-menu-name">{s.name}</span>{s.supporter && <span className="nw-supporter-tag">Supporter</span>}{s.id === selectedId && <Check />}
          </CommandItem>)}
        </CommandList>
      </Command>
    </PopoverContent>
  </Popover>;
}
