/** Saving and opening small text files, in a normal browser tab and inside a claude.ai artifact, where a page may not start downloads itself. */
const host = globalThis.claude?.use ? Promise.resolve(globalThis.claude.use('downloads')).catch(() => null) : null;
const late = (ms) => new Promise((r) => setTimeout(r, ms, null));

/** Offers a text file. Returns 'saved', 'declined' (the player said no) or 'no' (files cannot be saved here). */
export async function saveText(filename, data) {
  if (host) { const d = await Promise.race([host, late(4000)]); if (!d) return 'no'; try { await d.save({ filename, data }); return 'saved'; } catch (e) { return ['declined', 'rate_limited'].includes(e?.code) ? 'declined' : 'no'; } }
  try { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([data], { type: 'text/plain' })); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); return 'saved'; } catch { return 'no'; }
}
/** Copies text. When the browser refuses, `field` stays selected so it can be copied by hand. */
export async function copyText(text, field) {
  field?.select(); try { await navigator.clipboard.writeText(text); return true; } catch { try { return !!field && document.execCommand('copy'); } catch { return false; } }
}
