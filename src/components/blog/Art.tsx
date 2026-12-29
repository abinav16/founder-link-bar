import { Code, MousePointer2, Smartphone, Store, Users, type LucideIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import type { BlogSlug } from "@/lib/blog";

/**
 * One animated poster per article, each with its own scene. Every scene is
 * drawn inside x 100 to 700 and y 65 to 415, centred on 400, 240: that part
 * always fits whole, with space around it, whatever shape the box is. Only a
 * background, like the streets, may run past it to fill the box.
 * Without animation every scene rests on its finished picture.
 */
const INK = "#0c0c0d", GREY = "#8a9098", LINE = "#e4e7eb", DIM = "#2b2d31";

const after = (seconds: number): CSSProperties => ({ animationDelay: `${seconds.toFixed(2)}s` });

type TextProps = { x: number; y: number; size?: number; weight?: number; fill?: string; mid?: boolean; end?: boolean; className?: string; style?: CSSProperties; children: ReactNode };
const T = ({ size = 20, weight = 640, fill = INK, mid, end, ...rest }: TextProps) => (
  <text fontSize={size} fontWeight={weight} fill={fill} textAnchor={mid ? "middle" : end ? "end" : "start"} letterSpacing={size > 18 ? "-0.03em" : undefined} {...rest} />
);

const Pill = ({ x, y, light }: { x: number; y: number; light?: boolean }) => (
  <g>
    <rect x={x} y={y} width={104} height={28} rx={14} fill={light ? "#fff" : INK} />
    <text x={x + 52} y={y + 18.5} fontSize={11.5} fontWeight={720} letterSpacing=".06em" textAnchor="middle" fill={light ? INK : "#fff"}>STARTUPBAR</text>
  </g>
);

const Bar = ({ x, y, w, name, light }: { x: number; y: number; w: number; name: string; light?: boolean }) => (
  <g>
    <rect x={x} y={y} width={w} height={50} rx={25} fill={light ? "#fff" : INK} />
    <Pill x={x + 11} y={y + 11} light={!light} />
    <T x={x + 130} y={y + 31.5} size={18} fill={light ? INK : "#fff"}>{name}</T>
  </g>
);

const Tick = ({ x, y, stroke = "#fff", ...rest }: { x: number; y: number; stroke?: string; className?: string; style?: CSSProperties }) => (
  <path d={`M${x} ${y}l6 6 12-13`} fill="none" stroke={stroke} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" pathLength={1} {...rest} />
);

/** Each listing gets stamped: free, or paid. */
const Stamps = () => (
  <>
    <rect x={170} y={72} width={460} height={336} rx={30} fill="#fff" />
    <rect x={182} y={84} width={436} height={62} rx={20} fill={INK} />
    {["StartupBar", "DevHunt", "TinyLaunch", "Uneed", "BetaList"].map((name, i) => {
      const paid = i === 4, y = 84 + i * 63;
      return (
        <g key={name}>
          {i > 1 && <path d={`M204 ${y}H596`} stroke={LINE} />}
          <T x={206} y={y + 39} size={23} fill={i ? (paid ? GREY : INK) : "#fff"}>{name}</T>
          {paid && <path className="a-draw" style={after(2.1)} d={`M206 ${y + 32}h82`} stroke={GREY} strokeWidth={3} pathLength={1} />}
          <g className="a-stamp" style={after(0.3 + i * 0.4)}>
            <rect x={516} y={y + 14} width={80} height={35} rx={10} fill={i ? (paid ? "#fff" : LINE) : "#fff"} stroke={paid ? GREY : "none"} strokeWidth={2} />
            <T x={556} y={y + 38} size={18} mid fill={paid ? GREY : INK}>{paid ? "Paid" : "Free"}</T>
          </g>
        </g>
      );
    })}
  </>
);

/** Social posts sink and disappear; the bar stays where it is. */
const SinkingPosts = () => (
  <>
    {[[110, 0], [250, 2.6], [400, 1.2], [545, 3.8], [330, 4.9]].map(([x, d]) => (
      <g key={x} className="a-sink" style={after(-d)}>
        <rect x={x} y={90} width={150} height={112} rx={20} fill={DIM} />
        <circle cx={x + 28} cy={118} r={12} fill="#4a4d53" /><rect x={x + 48} y={113} width={66} height={9} rx={4.5} fill="#4a4d53" />
        <rect x={x + 16} y={144} width={116} height={8} rx={4} fill="#3d4046" /><T x={x + 16} y={184} size={14} fill="#777c84">0 likes</T>
      </g>
    ))}
    <Bar x={140} y={215} w={520} name="Your startup" light />
    <T x={632} y={246.5} size={16} end fill={GREY}>Still here</T>
  </>
);

/** One launch day, then every other day filled by the bar. */
const Calendar = () => (
  <>
    {Array.from({ length: 28 }, (_, i) => {
      const x = 159 + (i % 7) * 70, y = 82 + Math.floor(i / 7) * 58;
      return (
        <g key={i}>
          <rect x={x} y={y} width={62} height={50} rx={14} fill={DIM} />
          <rect className={i ? "a-light" : undefined} style={after(0.8 + i * 0.09)} x={x} y={y} width={62} height={50} rx={14} fill="#fff" />
          <T x={x + 31} y={y + 32} size={18} mid fill="#8d929a">{i + 1}</T>
        </g>
      );
    })}
    <g className="a-reach"><rect x={159} y={326} width={482} height={50} rx={25} fill="#fff" /></g>
    <Pill x={170} y={337} /><T x={289} y={357.5} size={18}>Seen after launch day</T>
  </>
);

/** A rocket that tries each crowd and lands on the right one. */
const Targets = () => {
  const spots: [number, number, string, LucideIcon][] = [[155, 205, "Developers", Code], [315, 125, "Shops", Store], [485, 125, "Founders", Users], [645, 205, "Phone users", Smartphone]];
  return (
    <>
      {spots.map(([x, y, label, Icon], i) => (
        <g key={label}>
          <path d={`M400 385Q${(x + 400) / 2 + (x < 400 ? -40 : 40)} ${y + 150} ${x} ${y + 72}`} fill="none" stroke="#b9c0c8" strokeWidth={3} strokeDasharray="2 10" strokeLinecap="round" />
          <circle cx={x} cy={y} r={44} fill={i === 2 ? INK : "#fff"} />
          <circle className="a-ring" style={after(i * 0.7)} cx={x} cy={y} r={44} fill="none" stroke={INK} strokeWidth={3} />
          <Icon x={x - 17} y={y - 17} width={34} height={34} color={i === 2 ? "#fff" : INK} />
          <T x={x} y={y + 67} size={17} mid>{label}</T>
        </g>
      ))}
      <g className="a-rocket"><path d="M400 318c20 18 25 42 21 66h-42c-4-24 1-48 21-66Z" fill={INK} /><circle cx={400} cy={350} r={7} fill="#fff" /><path d="M379 366l-15 22 17-3zM421 366l15 22-17-3z" fill={INK} /><path className="a-flame" d="M390 389h20l-10 24z" fill={GREY} /></g>
    </>
  );
};

/** Ticks drawn by hand on a clipboard, then the launch button wakes up. */
const Clipboard = () => (
  <>
    <rect x={230} y={78} width={340} height={332} rx={30} fill="#fff" /><rect x={340} y={62} width={120} height={34} rx={14} fill={INK} />
    {["Sign up on a phone", "Show the price", "Join StartupBar", "Test the payment"].map((t, i) => (
      <g key={t}>
        <rect x={262} y={118 + i * 52} width={32} height={32} rx={10} fill="none" stroke="#c5cad1" strokeWidth={3} />
        <Tick x={269} y={134 + i * 52} stroke={INK} className="a-draw" style={after(0.4 + i * 0.5)} />
        <T x={312} y={141 + i * 52} size={21}>{t}</T>
      </g>
    ))}
    <rect x={258} y={334} width={284} height={54} rx={27} fill={LINE} /><rect className="a-light" style={after(2.6)} x={258} y={334} width={284} height={54} rx={27} fill={INK} />
    <T x={400} y={368} size={20} mid fill="#fff">Launch</T>
  </>
);

/** Pins drop onto a street map. */
const StreetMap = () => {
  const pin = (x: number, y: number, s: number) => <><path d={`M${x} ${y}c${-9 * s} ${-13 * s} ${-19 * s} ${-22 * s} ${-19 * s} ${-36 * s}a${19 * s} ${19 * s} 0 0 1 ${38 * s} 0c0 ${14 * s} ${-10 * s} ${23 * s} ${-19 * s} ${36 * s}Z`} fill={INK} /><circle cx={x} cy={y - 36 * s} r={7 * s} fill="#fff" /></>;
  return (
    <>
      <g stroke="#fff" strokeLinecap="round" fill="none"><path strokeWidth={26} d="M-400 330L1200 130M250-100L390 700M620-100L520 700" /><path strokeWidth={12} d="M-400 170L1200 60M-400 480L1200 300M90-100L170 700M770-100L740 700" /></g>
      {([[190, 240, "Maps", 63], [555, 170, "Directories", 104], [560, 345, "App stores", 102], [255, 370, "Forums", 78]] as const).map(([x, y, label, w], i) => (
        <g key={label} className="a-drop" style={after(0.3 + i * 0.35)}>{pin(x, y, 0.95)}<rect x={x + 22} y={y - 50} width={w} height={32} rx={16} fill="#fff" /><T x={x + 22 + w / 2} y={y - 28.5} size={16} mid>{label}</T></g>
      ))}
      <g className="a-drop" style={after(1.9)}>{pin(395, 272, 2)}<Pill x={343} y={281} /></g>
    </>
  );
};

/** A line that climbs from zero, with what moved it. */
const Climb = () => (
  <>
    <path d="M110 380H690" stroke="#3a3d42" strokeWidth={2} />
    <path className="a-draw is-slow" d="M110 378C220 374 260 350 320 322S450 280 510 210 620 120 690 92" fill="none" stroke="#fff" strokeWidth={7} strokeLinecap="round" pathLength={1} />
    {([[112, 378, "Day 1", 0], [318, 323, "StartupBar", 1], [508, 212, "First listing", 1.6], [688, 93, "First page", 2.2]] as const).map(([x, y, label, d]) => (
      <g key={label} className="a-pop" style={after(d)}><circle cx={x} cy={y} r={11} fill={INK} stroke="#fff" strokeWidth={5} /><T x={x - 18} y={y - 18} size={18} fill="#fff" end={x > 200}>{label}</T></g>
    ))}
  </>
);

/** A magnifier checks four reasons and stops on one. */
const Magnifier = () => (
  <>
    {["Not on Google", "Wrong words", "Nobody knows you", "People leave"].map((t, i) => {
      const x = 116 + (i % 2) * 290, y = 90 + Math.floor(i / 2) * 156, hit = i === 2;
      return <g key={t}><rect x={x} y={y} width={278} height={144} rx={28} fill="#fff" />{hit && <rect className="a-light" style={after(2.7)} x={x} y={y} width={278} height={144} rx={28} fill={INK} />}<T x={x + 24} y={y + 42} size={18} fill={GREY}>{i + 1}</T><T x={x + 24} y={y + 118} size={24} fill={hit ? "#fff" : INK} className={hit ? "a-invert" : undefined} style={hit ? after(2.7) : undefined}>{t}</T></g>;
    })}
    <g className="a-inspect"><circle cx={330} cy={290} r={40} fill="rgb(160 170 182 / .25)" stroke={GREY} strokeWidth={9} /><path d="M359 319l30 30" stroke={GREY} strokeWidth={14} strokeLinecap="round" /></g>
  </>
);

/** An empty search, then your startup turns up. */
const EmptySearch = () => (
  <>
    <rect x={130} y={92} width={540} height={68} rx={34} fill="#fff" stroke="#d5dade" strokeWidth={2} />
    <circle cx={170} cy={124} r={10} fill="none" stroke={INK} strokeWidth={4} /><path d="M178 132l8 8" stroke={INK} strokeWidth={4} strokeLinecap="round" />
    <T className="a-type" x={204} y={134} size={23} weight={520}>site:yourstartup.com</T>
    <g className="a-nothing"><T x={400} y={262} size={36} mid fill={GREY}>No results</T><rect x={300} y={288} width={200} height={9} rx={4.5} fill={LINE} /><rect x={340} y={310} width={120} height={9} rx={4.5} fill={LINE} /></g>
    <g className="a-found"><rect x={130} y={196} width={540} height={150} rx={28} fill={INK} /><T x={162} y={238} size={16} weight={500} fill={GREY}>yourstartup.com</T><T x={162} y={276} size={29} fill="#fff">Your startup</T><rect x={162} y={300} width={400} height={9} rx={4.5} fill="#44474d" /><rect x={162} y={319} width={260} height={9} rx={4.5} fill="#44474d" /></g>
  </>
);

/** Someone waiting for a timer, beside someone who chose to click. */
const TimerOrClick = () => (
  <>
    <circle cx={250} cy={212} r={86} fill="none" stroke={DIM} strokeWidth={16} /><circle className="a-timer" cx={250} cy={212} r={86} fill="none" stroke="#fff" strokeWidth={16} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={0.35} transform="rotate(-90 250 212)" />
    <T x={250} y={226} size={40} mid fill="#fff">10s</T><T x={250} y={362} size={23} mid fill="#fff">Paid to wait</T>
    <rect x={440} y={132} width={240} height={160} rx={24} fill="#fff" /><path d="M440 178v-22a24 24 0 0 1 24-24h192a24 24 0 0 1 24 24v22z" fill={INK} /><Pill x={450} y={141} light /><T x={566} y={160.5} size={15} fill="#fff">Your startup</T>
    <rect x={462} y={204} width={150} height={10} rx={5} fill={LINE} /><rect x={462} y={226} width={104} height={10} rx={5} fill={LINE} />
    <circle className="a-ripple" cx={616} cy={164} r={26} fill="none" stroke={GREY} strokeWidth={4} /><g className="a-aim"><MousePointer2 x={608} y={156} width={44} height={44} fill={INK} color="#fff" strokeWidth={1.5} /></g>
    <T x={560} y={362} size={23} mid>Chose to click</T>
  </>
);

/** Fifteen cards that turn over in a wave. */
const Ideas = () => (
  <>
    {Array.from({ length: 15 }, (_, i) => {
      const x = 122 + (i % 5) * 113, y = 88 + Math.floor(i / 5) * 104;
      return <g key={i} className="a-turn" style={after(((i % 5) + Math.floor(i / 5)) * 0.16)}><rect x={x} y={y} width={102} height={92} rx={20} fill={i === 7 ? "#fff" : DIM} /><T x={x + 51} y={y + 57} size={32} mid fill={i === 7 ? INK : "#fff"}>{i + 1}</T></g>;
    })}
  </>
);

/** A receipt that prints, and every line is $0. */
const Receipt = () => (
  <>
    <defs><clipPath id="blog-receipt"><rect x={200} y={92} width={400} height={400} /></clipPath></defs>
    <g clipPath="url(#blog-receipt)"><g className="a-print">
      <path d="M252 80H548V392l-18.5-14-18.5 14-18.5-14-18.5 14-18.5-14-18.5 14-18.5-14-18.5 14-18.5-14-18.5 14-18.5-14-18.5 14-18.5-14-18.5 14-18.5-14-18.5 14Z" fill="#fff" />
      {["StartupBar", "Search Console", "Kit", "Tally"].map((t, i) => <g key={t}><T x={278} y={142 + i * 40} size={19}>{t}</T><T x={522} y={142 + i * 40} size={19} end fill={GREY}>$0</T></g>)}
      <path d="M278 288H522" stroke={GREY} strokeWidth={2} strokeDasharray="5 6" /><T x={278} y={342} size={34}>Total</T><T x={522} y={342} size={34} end>$0</T>
    </g></g>
    <rect x={210} y={72} width={380} height={30} rx={15} fill={INK} />
  </>
);

/** Five hours filling a clock. */
const FiveHours = () => (
  <>
    <circle cx={258} cy={240} r={112} fill="none" stroke={DIM} strokeWidth={34} />
    {["Be seen", "Be found", "Talk", "Fix", "Check"].map((t, i) => (
      <g key={t}>
        <circle className="a-hour" style={after(0.3 + i * 0.5)} cx={258} cy={240} r={112} fill="none" stroke={["#fff", "#d3d7dc", "#adb3bb", "#8a9098", "#686d75"][i]} strokeWidth={34} pathLength={100} strokeDasharray="18.5 81.5" strokeDashoffset={-20 * i} transform="rotate(-90 258 240)" />
        <g className="a-slide" style={after(0.3 + i * 0.5)}><rect x={432} y={126 + i * 53} width={16} height={16} rx={5} fill={["#fff", "#d3d7dc", "#adb3bb", "#8a9098", "#686d75"][i]} /><T x={464} y={142 + i * 53} size={25} fill="#fff">{t}</T></g>
      </g>
    ))}
    <T x={258} y={246} size={42} mid fill="#fff">5 hours</T><T x={258} y={274} size={18} mid fill={GREY}>a week</T>
  </>
);

/** One bar, and every phone or computer goes to its own place. */
const RightStore = () => (
  <>
    <rect x={120} y={76} width={560} height={64} rx={32} fill={INK} /><rect x={140} y={92} width={32} height={32} rx={10} fill="#fff" /><path d="M150 108h12M156 102v12" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
    <T x={188} y={116} size={22} fill="#fff">Your app</T><rect x={524} y={86} width={146} height={44} rx={22} fill="#fff" /><T x={597} y={114.5} size={18} mid>Get the app</T>
    {([[190, "App Store"], [400, "Google Play"], [610, "Your website"]] as const).map(([x, label], i) => (
      <g key={label}>
        <path className="a-draw" style={after(0.4 + i * 0.7)} d={`M400 150C400 196 ${x} 160 ${x} 208`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" pathLength={1} />
        {i < 2 ? <rect x={x - 46} y={218} width={92} height={150} rx={22} fill="#fff" stroke={INK} strokeWidth={6} /> : <><rect x={x - 80} y={250} width={160} height={104} rx={14} fill="#fff" stroke={INK} strokeWidth={6} /><rect x={x - 96} y={354} width={192} height={14} rx={7} fill={INK} /></>}
        <g className="a-pop" style={after(0.9 + i * 0.7)}><circle cx={x} cy={i < 2 ? 293 : 302} r={25} fill={INK} /><Tick x={x - 9} y={i < 2 ? 294 : 303} /></g>
        <T x={x} y={405} size={21} mid>{label}</T>
      </g>
    ))}
  </>
);

/** Two sites trade places in each other's bars. */
const Trade = () => (
  <>
    {([[108, "Invoice tool"], [416, "Time tracker"]] as const).map(([x, name]) => (
      <g key={name}><rect x={x} y={96} width={276} height={288} rx={30} fill="#fff" /><rect x={x + 14} y={110} width={248} height={56} rx={20} fill={LINE} /><T x={x + 26} y={232} size={30}>{name}</T><rect x={x + 26} y={258} width={210} height={11} rx={5.5} fill={LINE} /><rect x={x + 26} y={282} width={146} height={11} rx={5.5} fill={LINE} /><rect x={x + 26} y={316} width={92} height={40} rx={20} fill={LINE} /></g>
    ))}
    {([[128, "Time tracker", "a-trade"], [436, "Invoice tool", "a-trade is-back"]] as const).map(([x, name, move]) => (
      <g key={name} className={move}><rect x={x} y={116} width={236} height={44} rx={22} fill={INK} /><T x={x + 118} y={144.5} size={19} mid fill="#fff">{name}</T></g>
    ))}
  </>
);

const Person = ({ x, y, s = 1, fill, ...rest }: { x: number; y: number; s?: number; fill: string; className?: string; style?: CSSProperties }) => (
  <g {...rest} fill={fill}><circle cx={x} cy={y} r={7 * s} /><path d={`M${x - 11 * s} ${y + 25 * s}c0-${20 * s} ${22 * s}-${20 * s} ${22 * s} 0z`} /></g>
);

/** Testers gather around an app that installs. */
const Install = () => (
  <>
    {([[160, 130], [235, 205], [150, 275], [240, 345], [640, 130], [565, 205], [650, 275], [560, 345]] as const).map(([x, y], i) => (
      <g key={i} className="a-pop" style={after(1.4 + i * 0.18)}><circle cx={x} cy={y} r={33} fill={DIM} /><Person x={x} y={y - 7} s={1.15} fill="#fff" /></g>
    ))}
    <rect x={305} y={72} width={190} height={900} rx={38} fill="#fff" stroke="#4a4d53" strokeWidth={9} />
    <Pill x={348} y={92} /><rect x={355} y={142} width={90} height={90} rx={26} fill={INK} /><path d="M382 187h36M400 169v36" stroke="#fff" strokeWidth={8} strokeLinecap="round" />
    <T x={400} y={268} size={24} mid>Your app</T>
    <rect x={334} y={292} width={132} height={44} rx={22} fill={LINE} /><g className="a-reach"><rect x={334} y={292} width={132} height={44} rx={22} fill={INK} /></g><T x={400} y={321} size={18} mid fill="#fff">Install</T>
  </>
);

/** The switch from trying to paying. */
const Switch = () => (
  <>
    <Bar x={190} y={84} w={420} name="Your SaaS" />
    <rect x={240} y={176} width={320} height={136} rx={68} fill="#cfd5db" /><rect className="a-light" style={after(1)} x={240} y={176} width={320} height={136} rx={68} fill={INK} />
    <circle className="a-knob" cx={492} cy={244} r={56} fill="#fff" /><Tick x={483} y={245} stroke={INK} className="a-draw" style={after(1.2)} />
    <T x={308} y={362} size={27} mid fill={GREY}>Trying it</T><T x={492} y={362} size={27} mid>Paying</T>
  </>
);

/** A hundred people arriving in three groups. */
const Crowd = () => (
  <>
    {Array.from({ length: 100 }, (_, i) => {
      const group = i < 10 ? 0 : i < 50 ? 1 : 2;
      return <g key={i}><Person x={121 + (i % 20) * 29.4} y={128 + Math.floor(i / 20) * 54} fill={DIM} /><Person className="a-light" style={after(group * 1.1 + (i - [0, 10, 50][group]) * [0.08, 0.02, 0.016][group])} x={121 + (i % 20) * 29.4} y={128 + Math.floor(i / 20) * 54} fill={["#fff", "#c3c8cf", "#8a9098"][group]} /></g>;
    })}
    <T x={110} y={98} size={26} fill="#fff">1</T><T x={690} y={98} size={26} end fill="#fff">100</T>
  </>
);

/** Every cursor is one real click. */
const Clicks = () => (
  <>
    {[3, 4, 6, 9, 16, 28].map((count, col) => (
      <g key={count}>
        {Array.from({ length: count }, (_, i) => <g key={i} className="a-rain" style={after(col * 0.15 + i * 0.06)}><MousePointer2 x={122 + col * 98 + (i % 2) * 30} y={336 - Math.floor(i / 2) * 19} width={24} height={24} fill={col === 2 ? INK : "#aab1b9"} color={col === 2 ? INK : "#aab1b9"} /></g>)}
        <T x={149 + col * 98} y={394} size={25} mid fill={col === 2 ? INK : GREY}>{count}</T>
      </g>
    ))}
  </>
);

/** ground: the colour and pattern behind the scene. move: what puts the drawing in the exact middle. */
const POSTERS: Record<BlogSlug, { ground: string; move?: string; art: () => ReactNode }> = {
  "free-startup-listing-sites": { ground: "is-mist", art: Stamps },
  "get-website-traffic-without-social-media": { ground: "is-dark", art: SinkingPosts },
  "product-hunt-alternatives": { ground: "is-dark is-glow", move: "0 11", art: Calendar },
  "where-to-launch-your-startup": { ground: "is-mist is-dots", move: "-2 -7", art: Targets },
  "startup-launch-checklist": { ground: "is-steel", move: "0 4", art: Clipboard },
  "list-your-website-for-free": { ground: "is-steel", move: "-18 -4", art: StreetMap },
  "traffic-to-a-new-website": { ground: "is-dark is-squared", move: "3 17", art: Climb },
  "why-is-my-website-not-getting-traffic": { ground: "is-mist", art: Magnifier },
  "website-not-showing-on-google": { ground: "is-white", move: "0 21", art: EmptySearch },
  "do-traffic-exchanges-work": { ground: "is-dark is-split", art: TimerOrClick },
  "free-marketing-ideas-for-startups": { ground: "is-dark is-glow", move: "1 2", art: Ideas },
  "free-marketing-tools-for-startups": { ground: "is-steel is-lines", move: "0 8", art: Receipt },
  "market-your-startup-with-no-money": { ground: "is-dark", move: "55 0", art: FiveHours },
  "how-to-promote-your-app-for-free": { ground: "is-mist is-squared", art: RightStore },
  "cross-promotion-for-startups": { ground: "is-steel is-dots", art: Trade },
  "get-first-users-for-your-app": { ground: "is-dark is-rings", art: Install },
  "first-customers-for-saas": { ground: "is-mist is-lines", move: "0 14", art: Switch },
  "first-100-users": { ground: "is-dark", move: "0 19", art: Crowd },
  "how-many-clicks-does-a-startup-get": { ground: "is-white is-squared", move: "6 -6", art: Clicks },
};

export function BlogArt({ slug }: { slug: BlogSlug }) {
  const { ground, move, art: Scene } = POSTERS[slug];
  return <div className={`blog-art ${ground}`} aria-hidden="true"><svg viewBox="70 40 660 400"><g transform={move && `translate(${move})`}><Scene /></g></svg></div>;
}
