// Κοινά Hi-Fi για όλες τις κάρτες και τα βίντεο social (HTML → Playwright → PNG/MP4).
// Η κάρτα είναι μια «οθόνη» (#111111) μέσα σε σκούρο πλαίσιο γραφίτη (#2A2D31). LED (#2BE36B) μόνο για ό,τι μετράει.
// Χρώμα ομάδας: ΜΟΝΟ μέσα στο teamTag(). Γραμματοσειρές ενσωματωμένες (data:), χωρίς δίκτυο.
import { BRAND, fontFaceCss } from '../src/brand.mjs';

const B = BRAND.dark;   // σκούρο, όπως το site (απόφαση 11/12)
export const C = { face: B.face, screen: '#111111', ink: B.ink, onScreen: B.inkOnScreen, muted: B.mutedOnScreen, mutedFace: B.muted, line: '#2B2E32', lineFace: B.line, led: B.led, ledInk: B.ledInk, bad: B.bad, badInk: B.badInk, dim: '#3A3E43' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let FONTS;

/** <style> με γραμματοσειρές, χρώματα και τα κοινά στοιχεία (πλαίσιο, λωρίδα LED, λογότυπο, ετικέτα, teamtag, vu). */
export function cardHead({ frame = 24 } = {}) {
  FONTS ??= fontFaceCss({ embed: true });
  return `<style>${FONTS}
*{box-sizing:border-box;margin:0}
body{background:${C.screen};color:${C.onScreen};font-family:'${BRAND.font.text}',Arial,sans-serif;font-weight:500;box-shadow:inset 0 0 0 ${frame}px ${C.face},inset 0 0 0 ${frame + 2}px ${C.lineFace}}
.mono{font-family:'${BRAND.font.mono}',monospace;letter-spacing:-.03em}
.bar{position:absolute;left:${frame}px;right:auto;top:${frame}px;height:10px;width:calc(100% - ${2 * frame}px);max-width:calc(100% - ${2 * frame}px);background:${C.led}}
.top{display:flex;justify-content:space-between;align-items:center;gap:24px}
.brand{display:flex;width:max-content;align-items:center;gap:16px;font-size:44px;font-weight:800;letter-spacing:-.01em;white-space:nowrap}
.led{display:inline-block;width:18px;height:18px;border-radius:50%;background:${C.led};box-shadow:0 0 14px ${C.led};flex:none}
.tag{display:inline-flex;align-items:center;gap:12px;background:${C.face};color:${C.ink};border-radius:4px;padding:12px 22px;font-size:26px;font-weight:800;white-space:nowrap}
.tag::before{content:"";display:inline-block;vertical-align:middle;margin-right:12px;width:12px;height:12px;border-radius:50%;background:${C.led};box-shadow:0 0 0 2px ${C.ink}}
.teamtag{display:inline-flex;align-items:center;gap:12px;font-weight:700}.teamtag i{display:inline-block;width:12px;height:1.1em;border-radius:2px}
.vu{display:flex;gap:8px;align-items:flex-end}.vu i{flex:1 1 0;display:block;height:100%;background:${C.dim};border-radius:2px}.vu i.vu-on{background:${C.led}}
</style>`;
}
export const brandMark = () => `<div class="brand"><i class="led"></i>BasketballStats</div>`;
/** Ετικέτα ομάδας: η ΜΟΝΗ θέση όπου εμφανίζεται το χρώμα ομάδας. */
export const teamTag = (name, colour) => `<span class="teamtag"><i style="background:${esc(colour || C.dim)}"></i>${esc(name)}</span>`;
/** Μπάρες τύπου VU· οι «on» σε LED. */
export const vuBars = (values, { on = () => true } = {}) => `<div class="vu">${values.map((v, i) => `<i class="${on(v, i) ? 'vu-on' : 'vu-off'}"></i>`).join('')}</div>`;
