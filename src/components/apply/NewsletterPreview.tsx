import { Archive, ChevronLeft, Inbox, Reply, Send, Star, Trash2 } from "lucide-react";
import { newsletterDateLabel } from "@/lib/newsletter-slots";
import { PhoneStatus } from "./DeviceFrames";
import { StartupLogo } from "./StartupLogo";

type Props = { name: string; desc: string; url: string; date?: string };

/** The sponsor card, then the weekly stats, in the same style as the real email. */
function EmailBody({ name, desc, url }: Props) {
  const startup = name.trim() || "Your startup";
  return (
    <div className="nl-body">
      <div className="nl-brand"><img src="/favicon.png" alt="" /><b>StartupBar</b></div>
      <section className="nl-sponsor">
        <p>This week's sponsor</p>
        <div>
          <StartupLogo url={url} name={name} size={50} />
          <div><h3>{startup}</h3><span>{desc.trim() || "Your one liner goes here"}</span></div>
        </div>
        <span className="nl-visit"><span>Visit {startup}</span> →</span>
      </section>
      <p className="nl-meta">Weekly summary · Last 7 days</p>
      <h2>Your weekly stats.</h2>
      <div className="nl-stats">{["Impressions", "Clicks", "Click rate"].map((label) => <div key={label}><span>{label}</span><i /></div>)}</div>
      <div className="nl-lines"><i /><i /><i /></div>
    </div>
  );
}

export function NewsletterPreview({ mobile = false, ...props }: Props & { mobile?: boolean }) {
  const date = props.date ? newsletterDateLabel(props.date) : "Sunday";
  if (mobile) return (
    <div className="nl is-phone">
      <PhoneStatus />
      <div className="nl-phone-nav"><span><ChevronLeft /> Inbox</span><span><Archive /><Trash2 /><Reply /></span></div>
      <div className="nl-from"><img src="/favicon.png" alt="" /><div><b>StartupBar</b><span>{date}</span></div></div>
      <p className="nl-subject">Your StartupBar weekly stats</p>
      <EmailBody {...props} />
    </div>
  );
  return (
    <div className="nl">
      <aside>
        <div className="nl-dots"><i /><i /><i /></div>
        <span className="is-on"><Inbox /> Inbox</span><span><Star /> Starred</span><span><Send /> Sent</span>
      </aside>
      <main>
        <div className="nl-from"><img src="/favicon.png" alt="" /><div><b>Your StartupBar weekly stats</b><span>StartupBar to you</span></div><time>{date}</time></div>
        <EmailBody {...props} />
      </main>
    </div>
  );
}
