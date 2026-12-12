// Low-fidelity wireframes. Run: node docs/wireframes/build.mjs
import { writeFileSync } from 'node:fs';
const mobile = {
  '1 Splash': ['sp:130', 'logo', 'c!:TripSmart', 'c!:Checking your session'],
  '2 Onboarding': ['img:170', 'h:Plan it once, carry it with you', 't:Find a city, get a day by day plan, split the money.', 'dots', 'b:Next', 'l:Skip'],
  '3 Login': ['h:Sign in', 'i:Email', 'i:Password', 'l:Forgot password?', 'b:Sign in', 'l:Create an account'],
  '4 Registration': ['h:Create account', 'i:Name', 'i:Email', 'i:Password', 'i:Home currency', 'b:Create account'],
  '5 Forgot password': ['h:Reset password', 't:We email you a reset link.', 'i:Email', 'b:Send link', 'l:Back to sign in'],
  '6 Home': ['h:Hello, Ana', 'big:Next trip|LIS  in 12 days', 'row:Budget|Weather', 'h2:For your interests', 'cards', 'tabs:0'],
  '7 Explore': ['i:Search cities', 'chips:All,Food,Art,Nature', 'img:90', 'img:90', 'img:90', 'tabs:1'],
  '8 Destination search': ['i:Lisb|', 'chips:All,Capitals,Large cities', 'c:Lisbon|Portugal', 'c:Lisbon|Ohio, United States', 'c:Lisbon|North Dakota, US'],
  '9 Destination details': ['img:130', 'h:Lisbon', 't:Portugal · 518k people', 'row:Weather|Holidays', 't:Summary from Wikipedia...', 'b:Plan a trip here', 's:See attractions'],
  '10 Attractions': ['chips:All,Museum,Park,Historic', 'c:Belem Tower|Historic · 6 km', 'c:Gulbenkian|Museum · 2 km', 'c:Edward VII Park|Park · 1 km', 'f:Data from OpenStreetMap'],
  '11 Attraction details': ['img:120', 'h:Belem Tower', 'chips:Historic,Outdoor', 't:Description...', 'map:80', 'row:Hours|Website', 'b:Add to a trip'],
  '12 Favorites': ['chips:Cities,Sights', 'c:Lisbon|Portugal        [saved]', 'c:Kyoto|Japan           [saved]', 'c:Louvre|Paris            [saved]'],
  '13 My trips': ['h2:Invitation', 'c:Rome with Leo|Accept   Decline', 'chips:Upcoming,Past', 'big:LIS|12-16 Jan', 'big:KYO|3-9 Apr', 'tabs:2'],
  '14 Create trip': ['i:Destination', 'cal', 'row:Budget|Currency', 'chips:Food,Art,Nature,History', 'chips:Relaxed,Balanced,Packed', 'b:Create trip'],
  '15 Trip details': ['big:LIS Lisbon|12-16 Jan · 5 days', 'row:Itinerary|Map', 'row:Budget|Weather', 'row:Packing|Companions', 'h2:Today', 'c:09:30 Belem Tower|75 min'],
  '16 Edit trip': ['i:Trip name', 'cal', 'row:Budget|Currency', 'b:Save changes', 's:Delete trip'],
  '17 Itinerary': ['chips:12,13,14,15,16', 't:Rain likely. Indoor day.', 'stop:09:30 Gulbenkian', 'stop:12:30 Lunch', 'stop:13:45 Tile museum', 'stop:16:00 Viewpoint', 's:Edit day'],
  '18 Generate itinerary': ['h:Plan my days', 'chips:Food,Art,Nature,History', 'h2:Pace', 'chips:Relaxed,Balanced,Packed', 'i:Start time', 'b:Generate'],
  '19 Edit itinerary': ['chips:12,13,14,15,16', 'c:09:30 Gulbenkian|up  down  edit', 'c:13:45 Tile museum|up  down  edit', 's:Group nearby stops', 'b:Add activity'],
  '20 Map': ['chips:All,12,13,14', 'map:260', 'c:2 Tile museum|13:45 · 1.4 km on foot', 'f:OpenFreeMap © OpenStreetMap'],
  '21 Weather': ['h:Lisbon', 'big:16°|Light rain', 'c:Mon 12|11-16°  70%', 'c:Tue 13|10-17°  5%', 'c:Wed 14|12-18°  0%', 'f:Open-Meteo, 3:40 PM'],
  '22 Currency converter': ['row:100 USD|92.40 EUR', 's:Swap', 'i:From', 'i:To', 't:1 USD = 0.924 EUR', 'f:Frankfurter, 11 Dec'],
  '23 Budget dashboard': ['big:340 left|of 900 EUR', 'bar:62', 'h2:By category', 'bar:40', 'bar:25', 'bar:12', 'b:Add expense', 's:History'],
  '24 Add expense': ['row:Amount|Currency', 't:= 27.70 EUR in trip currency', 'chips:Food,Transport,Hotel,Fun', 'i:What was it?', 'i:Date', 'b:Save expense'],
  '25 Expense history': ['chips:All,Food,Transport', 'h2:12 Jan', 'c:Dinner|30 USD · 27.70 EUR', 'c:Metro|6.60 EUR', 'h2:13 Jan', 'c:Museum|10 EUR'],
  '26 Packing checklist': ['bar:40', 'h2:Documents', 'k:Passport', 'k:Travel insurance', 'h2:Weather', 'o:Rain jacket', 'o:Umbrella', 'i:Add an item', 's:Suggest items'],
  '27 Travel companions': ['c:Ana (you)|Owner', 'c:Leo|Editor · joined', 'c:mia@...|Viewer · invited', 'h2:Invite', 'i:Email', 'chips:Viewer,Editor', 'b:Send invitation'],
  '28 Notification center': ['l:Mark all read', 'c:Itinerary ready|Lisbon · 2 min', 'c:Rain tomorrow|Lisbon · 1 h', 'c:80% spent|Lisbon · 1 d', 'tabs:3'],
  '29 Profile': ['logo', 'i:Name', 'i:Home city', 'i:Email', 'b:Save', 'c:Favorites|', 'c:Currency converter|', 'c:Settings|', 'tabs:4'],
  '30 Settings': ['h2:Notifications', 'sw:All notifications', 'sw:Trip reminders', 'sw:Weather alerts', 'sw:Budget warnings', 'h2:Preferences', 'i:Home currency', 'chips:°C,°F', 's:Sign out'],
};
const admin = {
  'A1 Admin login': ['sp:60', 'h:TripSmart admin', 'i:Email', 'i:Password', 'b:Sign in'],
  'A2 Dashboard': ['row:Users|Trips', 'row:Pushes|API errors', 'h2:Job runs', 'c:sendTripReminders|2 sent', 'c:checkTripWeather|1 sent', 'b:Run now'],
  'A3 User management': ['i:Search', 'c:ana@...|Active   Disable', 'c:leo@...|Disabled   Enable'],
  'A4 Trip management': ['chips:All,Upcoming,Past', 'c:Lisbon 12-16 Jan|ana@... · 3 members', 'c:Kyoto 3-9 Apr|leo@... · 1 member'],
  'A5 Push notifications': ['chips:Everyone,One person', 'i:Title', 'i:Message', 'i:Opens screen', 'b:Review and send', 't:Asks to confirm first'],
  'A6 API monitoring': ['c:Overpass|62% ok · 4.1 s', 'c:Open-Meteo|100% ok · 0.1 s', 'h2:Latest failures', 'c:502 Overpass|18:05'],
  'A7 Notification history': ['chips:All,Delivered,Failed', 'c:Itinerary ready|delivered', 'c:Budget warning|no device', 's:Check receipts'],
  'A8 Application settings': ['i:Daily activity limit', 'i:Budget warning %', 'i:Rain chance %', 'sw:Push enabled', 'chips:Simulate failure', 'b:Save'],
};
const W = 190, H = 360, P = 10, esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function frame(name, items) {
  let y = 14, o = '';
  const txt = (x, yy, s, size = 8, extra = '') => `<text x="${x}" y="${yy}" font-size="${size}" ${extra}>${esc(s)}</text>`;
  const box = (x, yy, w, h, fill = '#fff', r = 2) => `<rect x="${x}" y="${yy}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="#333" stroke-width=".7"/>`;
  const iw = W - 2 * P;
  for (const it of items) {
    const i = it.indexOf(':'), k = i < 0 ? it : it.slice(0, i), v = i < 0 ? '' : it.slice(i + 1);
    if (k === 'sp') y += +v;
    else if (k === 'logo') { o += `<circle cx="${W / 2}" cy="${y + 18}" r="16" fill="#ddd" stroke="#333" stroke-width=".7"/>`; y += 42; }
    else if (k === 'c!') { o += txt(W / 2, y + 9, v, 9, 'text-anchor="middle"'); y += 15; }
    else if (k === 'h') { o += txt(P, y + 12, v, 12, 'font-weight="700"'); y += 21; }
    else if (k === 'h2') { o += txt(P, y + 10, v, 9, 'font-weight="700"'); y += 16; }
    else if (k === 't' || k === 'f') { o += txt(P, y + 8, v, k === 'f' ? 6.5 : 7.5, 'fill="#555"'); y += 14; }
    else if (k === 'l') { o += txt(P, y + 8, v, 8, 'text-decoration="underline"'); y += 15; }
    else if (k === 'i') { o += box(P, y, iw, 21) + txt(P + 6, y + 13.5, v, 8, 'fill="#777"'); y += 27; }
    else if (k === 'b') { o += box(P, y, iw, 23, '#333') + txt(W / 2, y + 14.5, v, 8.5, 'fill="#fff" text-anchor="middle"'); y += 29; }
    else if (k === 's') { o += box(P, y, iw, 21) + txt(W / 2, y + 13.5, v, 8, 'text-anchor="middle"'); y += 27; }
    else if (k === 'c') { const [a, b] = v.split('|'); o += box(P, y, iw, 29) + txt(P + 6, y + 12, a, 8, 'font-weight="600"') + txt(P + 6, y + 23, b || '', 7, 'fill="#555"'); y += 34; }
    else if (k === 'big') { const [a, b] = v.split('|'); o += box(P, y, iw, 46, '#e4e4e4') + txt(P + 8, y + 19, a, 12, 'font-weight="700"') + txt(P + 8, y + 35, b, 9); y += 52; }
    else if (k === 'row') { const [a, b] = v.split('|'); const w = (iw - 6) / 2; o += box(P, y, w, 30) + txt(P + 6, y + 18, a) + box(P + w + 6, y, w, 30) + txt(P + w + 12, y + 18, b); y += 36; }
    else if (k === 'chips') { let x = P; for (const c of v.split(',')) { const w = c.length * 4.3 + 11; if (x + w > W - P) { x = P; y += 19; } o += box(x, y, w, 15, '#fff', 7) + txt(x + w / 2, y + 10, c, 7, 'text-anchor="middle"'); x += w + 4; } y += 21; }
    else if (k === 'img' || k === 'map') { const h = +v; o += box(P, y, iw, h, k === 'map' ? '#f3f3f3' : '#ddd') + `<path d="M${P} ${y}L${W - P} ${y + h}M${W - P} ${y}L${P} ${y + h}" stroke="#aaa" stroke-width=".6"/>` + txt(W / 2, y + h / 2 + 3, k === 'map' ? 'map' : 'photo', 8, 'text-anchor="middle"'); y += h + 7; }
    else if (k === 'cards') { const w = (iw - 6) / 2; o += box(P, y, w, 76, '#ddd') + box(P + w + 6, y, w, 76, '#ddd'); y += 83; }
    else if (k === 'bar') { o += box(P, y, iw, 9, '#eee') + `<rect x="${P}" y="${y}" width="${iw * v / 100}" height="9" fill="#555"/>`; y += 17; }
    else if (k === 'k' || k === 'o') { o += box(P, y, 10, 10, k === 'k' ? '#333' : '#fff') + txt(P + 16, y + 8.5, v); y += 17; }
    else if (k === 'sw') { o += txt(P, y + 10, v) + box(W - P - 22, y + 1, 22, 12, '#ccc', 6); y += 19; }
    else if (k === 'stop') { o += `<path d="M${P + 8} ${y - 4}V${y + 24}" stroke="#333"/><circle cx="${P + 8}" cy="${y + 8}" r="4" fill="#fff" stroke="#333"/>` + txt(P + 20, y + 11, v, 8.5); y += 28; }
    else if (k === 'dots') { [0, 1, 2].forEach((d) => (o += `<circle cx="${W / 2 - 10 + d * 10}" cy="${y + 5}" r="2.5" fill="${d ? '#ccc' : '#333'}"/>`)); y += 18; }
    else if (k === 'cal') { o += box(P, y, iw, 74); for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) o += `<rect x="${P + 6 + c * 23}" y="${y + 6 + r * 13}" width="17" height="9" fill="${r === 2 && c > 1 && c < 6 ? '#333' : '#eee'}"/>`; y += 81; }
    else if (k === 'tabs') { o += `<path d="M0 ${H - 34}H${W}" stroke="#333" stroke-width=".7"/>`; ['Home', 'Explore', 'Trips', 'Alerts', 'Profile'].forEach((t, n) => (o += txt(19 + n * 38, H - 14, t, 7, `text-anchor="middle" ${+v === n ? 'font-weight="700"' : 'fill="#777"'}`))); }
    if (y > H + 2 && k !== 'tabs') console.warn(`${name}: content is ${y - H}px too tall`);
  }
  return `<figure><figcaption>${esc(name)}</figcaption><svg viewBox="0 0 ${W} ${H}" font-family="Helvetica,Arial,sans-serif"><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="10" fill="#fafafa" stroke="#333"/>${o}</svg></figure>`;
}
const section = (t, set) => `<h2>${t}</h2><div class="grid">${Object.entries(set).map(([n, i]) => frame(n, i)).join('')}</div>`;
writeFileSync(new URL('./wireframes.html', import.meta.url), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>TripSmart wireframes</title><style>body{font:14px Helvetica,Arial,sans-serif;margin:24px;color:#222}h1{margin:0 0 4px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:18px}figure{margin:0;break-inside:avoid}figcaption{font-weight:700;margin-bottom:5px}svg{width:100%;max-width:230px}@page{size:A4 landscape;margin:10mm}</style><h1>TripSmart wireframes</h1><p>Low-fidelity layouts made before coding. 30 mobile screens and 8 admin screens.</p>${section('Mobile app', mobile)}${section('Web administration panel', admin)}</html>`);
console.log(Object.keys(mobile).length, 'mobile,', Object.keys(admin).length, 'admin');
