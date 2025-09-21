/* ======= Ajustes rápidos ======= */
const DRIFT_DURATION_MS = 3200;   // tiempo de caída libre inicial
const ATTRACT_SPEED     = 0.018;  // atracción (más bajo = más lento)
const SNOW_COUNT        = 200;    // “nieve” amarilla
const HEART_POINTS      = 900;    // suavidad del contorno del corazón
const TEXT_STEP         = 6;      // densidad del texto (↓ = más denso)
const TEXT_STRING       = "TE AMO";
/* =============================== */

const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d"); // máxima compatibilidad

/* ---------- tamaño y recomputación ---------- */
function resize() {
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
  rebuildTargets();            // recalcular formas al redimensionar
}
window.addEventListener("resize", resize);
resize();

/* ========== Nieve amarilla (fondo) ========== */
class Snow {
  constructor(){ this.reset(true); }
  reset(randomY=false){
    this.x = Math.random()*canvas.width;
    this.y = randomY ? Math.random()*canvas.height : -10;
    this.r = 1.6 + Math.random()*2.8;
    this.vy = 0.25 + Math.random()*0.55;
    this.ang = Math.random()*Math.PI*2;
    this.drift = 0.4 + Math.random()*0.7; // vaivén lateral
  }
  step(){
    this.ang += 0.01;
    this.y += this.vy;
    this.x += Math.sin(this.ang)*this.drift;
    if (this.y - this.r > canvas.height) this.reset(false);
    if (this.x < -20) this.x = canvas.width + 20;
    if (this.x > canvas.width + 20) this.x = -20;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI*2);
    ctx.fillStyle = "#FFD700";
    ctx.fill();
  }
}

/* ===== Partículas que forman corazón + texto ===== */
class Dot {
  constructor(color){
    this.color = color;
    this.x = Math.random()*canvas.width;
    this.y = Math.random()*canvas.height;
    this.size = 2 + Math.random()*2;
    this.free = true; // primero caen libres
    this.vy   = 0.55 + Math.random()*0.35;
    this.destX = this.x; this.destY = this.y;
  }
  setTarget(x,y){ this.destX = x; this.destY = y; }
  step(){
    if (this.free) {
      this.y += this.vy;
      if (this.y > canvas.height + 10){ this.y = -10; this.x = Math.random()*canvas.width; }
    } else {
      this.x += (this.destX - this.x) * ATTRACT_SPEED;
      this.y += (this.destY - this.y) * ATTRACT_SPEED;
    }
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI*2);
    ctx.fillStyle = this.color;
    ctx.fill();
  }
}

/* ---------- colores ---------- */
function gold(){ const l = 56 + Math.floor(Math.random()*18); return `hsl(51 100% ${l}%)`; }
function pink(){ const h = 335 + Math.random()*20, l = 55 + Math.random()*20; return `hsl(${h} 90% ${l}%)`; }

/* ------ contorno de corazón (escala que SIEMPRE entra) ------ */
function buildHeartOutline(count){
  const pts = [];
  const cx = canvas.width/2, cy = canvas.height/2;

  // Queremos que el corazón ocupe ~75% del menor lado:
  const minDim = Math.min(canvas.width, canvas.height);
  const targetWidth = minDim * 0.75;     // ancho deseado
  const baseWidth   = 32;                 // rango teórico en x: [-16,16]
  const s = targetWidth / baseWidth;      // escala final

  for (let i=0;i<count;i++){
    const t = (i / count) * Math.PI*2;
    const x = 16 * Math.pow(Math.sin(t),3);
    const y = 13*Math.cos(t) - 5*Math.cos(2*t) - 2*Math.cos(3*t) - Math.cos(4*t);
    pts.push({ x: cx + x*s, y: cy - y*s }); // CONTORNO (hueco)
  }
  return pts;
}

/* ------------- puntos del texto (centrado) ------------- */
function buildTextPoints(text){
  const off = document.createElement('canvas');
  const octx = off.getContext('2d');
  off.width = canvas.width; off.height = canvas.height;

  const minDim = Math.min(canvas.width, canvas.height);
  const size = minDim * 0.22; // cabe cómodo dentro del corazón
  octx.fillStyle = "#fff";
  octx.textAlign = "center";
  octx.textBaseline = "middle";
  octx.font = `bold ${size}px Arial, system-ui, Segoe UI`;
  octx.fillText(text, off.width/2, off.height/2);

  const data = octx.getImageData(0,0,off.width,off.height).data;
  const pts = [];
  for (let y=0;y<off.height;y+=TEXT_STEP){
    for (let x=0;x<off.width;x+=TEXT_STEP){
      const a = data[(y*off.width + x)*4 + 3];
      if (a > 128) pts.push({x,y});
    }
  }
  return pts;
}

/* ------------- targets y partículas globales ------------- */
const snows = Array.from({length: SNOW_COUNT}, () => new Snow());
let figureDots = [];
let heartTargets = [];
let textTargets  = [];

function rebuildTargets(){
  heartTargets = buildHeartOutline(HEART_POINTS);
  textTargets  = buildTextPoints(TEXT_STRING);

  const total = heartTargets.length + textTargets.length;

  // crear/ajustar número de partículas
  if (figureDots.length < total){
    const add = total - figureDots.length;
    for (let i=0;i<add;i++){
      const color = (i % 5 === 0) ? pink() : gold(); // mayoría doradas
      figureDots.push(new Dot(color));
    }
  } else if (figureDots.length > total){
    figureDots.length = total;
  }

  // destinos simultáneos: primero contorno del corazón, luego texto
  let idx = 0;
  for (let i=0;i<heartTargets.length;i++,idx++){
    const d = figureDots[idx], t = heartTargets[i];
    d.setTarget(t.x, t.y);
    d.color = gold(); // contorno dorado
  }
  for (let j=0;j<textTargets.length;j++,idx++){
    const d = figureDots[idx], t = textTargets[j];
    d.setTarget(t.x, t.y);
    d.color = (j % 2 === 0) ? "#ff6fb3" : pink(); // texto rosado
  }
}

/* ---------------- animación ---------------- */
let started = performance.now();
function tick(now){
  ctx.fillStyle = "#000";
  ctx.fillRect(0,0,canvas.width,canvas.height);

  // fondo
  for (const s of snows) s.step();
  // figura
  for (const d of figureDots) d.step();

  // tras el tiempo de “drift”, que se agrupen
  if (now - started > DRIFT_DURATION_MS){
    for (const d of figureDots) d.free = false;
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

/* ------------- audio (a prueba de que no exista) ------------- */
const bgm = document.getElementById("bgm");        // puede ser null
const btn = document.getElementById("audioBtn");   // puede ser null
function updateBtn(){ if(btn && bgm) btn.textContent = bgm.muted ? "🔇" : "🔊"; }
if (btn && bgm){
  btn.addEventListener("click", () => {
    try{ bgm.play(); }catch(e){}
    bgm.muted = !bgm.muted; updateBtn();
  });
  window.addEventListener("click", () => {
    if (bgm.muted){ try{ bgm.play(); }catch(e){} bgm.muted = false; updateBtn(); }
  }, { once:true });
  updateBtn();
} else if (btn && !bgm){
  // si no hay <audio>, oculto el botón y sigo
  btn.style.display = "none";
}
