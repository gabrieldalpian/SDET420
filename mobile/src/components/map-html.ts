/** Map page: MapLibre with OpenFreeMap tiles (free, no key). Runs in a WebView, or an iframe on the web. */
export interface MapPoint { id: string; latitude: number; longitude: number; label: string; title: string; color: string }
export interface MapProps { points: MapPoint[]; center: { latitude: number; longitude: number }; selectedId?: string | null; onSelect?: (id: string | null) => void; line?: boolean; dark?: boolean }

const VERSION = '5.6.0';
export function mapHtml({ points, center, line, dark }: MapProps): string {
  // "<" is escaped so a place name can never close the script tag.
  const data = JSON.stringify({ points, center: [center.longitude, center.latitude], line: !!line }).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" media="print" onload="this.media='all'" href="https://unpkg.com/maplibre-gl@${VERSION}/dist/maplibre-gl.css">
<style>html,body,#map{height:100%;margin:0;background:${dark ? '#17211D' : '#E9EDE8'}}
.pin{min-width:28px;height:28px;padding:0 6px;box-sizing:border-box;border-radius:8px;border:2px solid #fff;color:#fff;font:700 14px/24px system-ui,sans-serif;text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.45);cursor:pointer}
.pin.on{outline:3px solid #FFCB05;z-index:5}
#msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:15px system-ui,sans-serif;color:${dark ? '#A3B3AB' : '#566660'};padding:24px;text-align:center}</style></head>
<body><div id="map"></div><div id="msg">Loading map</div>
<script>
function start(){
const D=${data},msg=document.getElementById('msg');
const post=(m)=>{const s=JSON.stringify(m);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(s);else parent.postMessage(s,'*')};
const pins={};
function select(id){for(const k in pins)pins[k].classList.toggle('on',k===id)}
if(!window.maplibregl){msg.textContent='The map needs an internet connection.';post({type:'error'})}else{
const map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/liberty',center:D.center,zoom:12,attributionControl:{compact:false}});
map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');
map.on('load',()=>{msg.remove();post({type:'ready'});
if(D.line&&D.points.length>1){map.addSource('route',{type:'geojson',data:{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:D.points.map(p=>[p.longitude,p.latitude])}}});
map.addLayer({id:'route',type:'line',source:'route',paint:{'line-color':'#00604A','line-width':4,'line-dasharray':[1.5,1.2]}})}});
map.on('error',()=>{if(!map.loaded()&&msg.isConnected)msg.textContent='The map could not load. Check your connection.'});
const box=new maplibregl.LngLatBounds();
for(const p of D.points){const el=document.createElement('div');el.className='pin';el.style.background=p.color;el.textContent=p.label;el.title=p.title;el.setAttribute('role','button');el.setAttribute('aria-label',p.title);
el.addEventListener('click',(e)=>{e.stopPropagation();select(p.id);post({type:'select',id:p.id})});pins[p.id]=el;
new maplibregl.Marker({element:el}).setLngLat([p.longitude,p.latitude]).addTo(map);box.extend([p.longitude,p.latitude])}
if(D.points.length>1)map.fitBounds(box,{padding:50,maxZoom:15,duration:0});else if(D.points.length)map.jumpTo({center:[D.points[0].longitude,D.points[0].latitude],zoom:14});
map.on('click',()=>{select(null);post({type:'select',id:null})});
window.show=(id)=>{select(id);const p=D.points.find(x=>x.id===id);if(p)map.easeTo({center:[p.longitude,p.latitude]})};
window.addEventListener('message',(e)=>{if(typeof e.data==='string'&&e.data.startsWith('show:'))window.show(e.data.slice(5))});
}}
</script>
<script async onload="start()" onerror="start()" src="https://unpkg.com/maplibre-gl@${VERSION}/dist/maplibre-gl.js"></script></body></html>`;
}
