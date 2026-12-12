import { StartupFavicon } from "@/components/StartupFavicon";

/** The founder's logo in the previews: their site icon once we know it, a clean black mark until then. */
export function StartupLogo({ url, name, size }: { url: string; name: string; size: number }) {
  const radius = Math.round(size * 0.28);
  if (url.trim()) return (
    <span className="grid shrink-0 place-items-center overflow-hidden border border-black/10 bg-white text-black" style={{ width: size, height: size, borderRadius: radius }}>
      <StartupFavicon url={url} name={name} size={Math.round(size * 0.68)} className="!bg-transparent !text-black" />
    </span>
  );
  const typed = name.trim() && !/^your startup$/i.test(name.trim()) ? name.trim().charAt(0).toUpperCase() : null;
  return (
    <span className="grid shrink-0 place-items-center bg-black font-bold leading-none text-white" style={{ width: size, height: size, borderRadius: radius, fontSize: size * 0.5 }}>
      {typed ?? (
        <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6} fill="currentColor" aria-hidden>
          <path d="M12 1.5c.9 6.2 3.3 8.9 9.8 10.5-6.5 1.6-8.9 4.3-9.8 10.5C11.1 16.3 8.700 13.600 2.200 12 8.700 10.400 11.100 7.700 12 1.500Z" />
        </svg>
      )}
    </span>
  );
}
