/** Counts one view or click of the Supporter card in the blog. Never throws: a visit must not break over a count. */
export async function recordSupporterCard(startupId: string, click: boolean): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("record_supporter_card" as never, { _startup_id: startupId, _click: click } as never);
    if (error) console.error("[supporter-card] count", error.message);
  } catch (err) {
    console.error("[supporter-card] count", err);
  }
}
