// Pictures chosen from the computer: made small enough for the web, kept inside the draft until they are uploaded in the CMS.
const read = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(f); });
export async function prepare(file, max = 1600) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error('type');
  const data = await read(file), img = new Image(); img.src = data; await img.decode();
  const W = img.naturalWidth, H = img.naturalHeight, base = (file.name || 'picture').replace(/\.\w+$/, '');
  if (file.type === 'image/gif' || (W <= max && file.size < 350e3 && file.type !== 'image/webp')) return { name: file.name || base, data, w: W, h: H };
  const k = Math.min(1, max / W), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height);
  let clear = false; if (file.type !== 'image/jpeg') { const p = g.getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < p.length; i += 40) if (p[i] < 250) { clear = true; break; } }
  const out = clear ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .84);
  return out.length < data.length || file.type === 'image/webp' ? { name: base + (clear ? '.png' : '.jpg'), data: out, w: c.width, h: c.height } : { name: file.name, data, w: W, h: H };
}
export const blobOf = data => { const [m, b] = data.split(','), s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Blob([u], { type: /data:([^;]+)/.exec(m)[1] }); };
export const pickFile = accept => new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => ok(i.files[0] || null); i.oncancel = () => ok(null); i.click(); });
