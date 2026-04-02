'use strict';

/* ══════════════════════════════════════════
   배경 캔버스
══════════════════════════════════════════ */
(function () {
  const cv  = document.getElementById('bgCanvas');
  const ctx = cv.getContext('2d');
  const COL = ['#a020f0','#00d4ff','#ff3355','#00ff88','#ffd060','#6644ff'];

  class Star {
    constructor(init) {
      this.x   = Math.random() * cv.width;
      this.y   = init ? Math.random() * cv.height : -2;
      this.r   = .4 + Math.random() * 1.4;
      this.spd = .08 + Math.random() * .35;
      this.col = COL[Math.floor(Math.random() * COL.length)];
      this.t   = Math.random() * Math.PI * 2;
      this.opa = .3 + Math.random() * .6;
    }
    step() {
      this.y += this.spd; this.t += .02;
      if (this.y > cv.height + 2) { this.y = -2; this.x = Math.random() * cv.width; }
    }
    draw() {
      ctx.save();
      ctx.globalAlpha = this.opa * (.6 + .4 * Math.sin(this.t));
      ctx.shadowColor = this.col; ctx.shadowBlur = this.r * 5;
      ctx.fillStyle = this.col;
      ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, Math.PI*2); ctx.fill();
      ctx.restore();
    }
  }
  class Line {
    constructor() { this.reset(true); }
    reset(init) {
      this.x   = Math.random() * cv.width;
      this.y   = init ? Math.random() * cv.height : -80;
      this.len = 50 + Math.random() * 120;
      this.spd = .3 + Math.random() * .7;
      this.col = COL[Math.floor(Math.random() * COL.length)];
      this.opa = .06 + Math.random() * .12;
    }
    step() { this.y += this.spd; if (this.y > cv.height + this.len) this.reset(false); }
    draw() {
      const g = ctx.createLinearGradient(this.x, this.y-this.len, this.x, this.y);
      g.addColorStop(0,'transparent'); g.addColorStop(.5,this.col); g.addColorStop(1,'transparent');
      ctx.save(); ctx.globalAlpha=this.opa; ctx.strokeStyle=g; ctx.lineWidth=.8;
      ctx.shadowColor=this.col; ctx.shadowBlur=6;
      ctx.beginPath(); ctx.moveTo(this.x,this.y-this.len); ctx.lineTo(this.x,this.y); ctx.stroke();
      ctx.restore();
    }
  }
  let stars=[], lines=[];
  function resize() {
    cv.width=window.innerWidth; cv.height=window.innerHeight;
    const n = Math.floor(cv.width*cv.height/5000);
    stars = Array.from({length:n}, ()=>new Star(true));
    lines = Array.from({length:20}, ()=>new Line());
  }
  function loop() {
    ctx.clearRect(0,0,cv.width,cv.height);
    lines.forEach(l=>{l.step();l.draw();});
    stars.forEach(s=>{s.step();s.draw();});
    requestAnimationFrame(loop);
  }
  window.addEventListener('resize', resize);
  resize(); loop();
})();


/* ══════════════════════════════════════════
   게임 메인
══════════════════════════════════════════ */
const gc  = document.getElementById('gameCanvas');
const gct = gc.getContext('2d');

const scoreEl       = document.getElementById('scoreEl');
const levelEl       = document.getElementById('levelEl');
const levelBar      = document.getElementById('levelBar');
const livesEl       = document.getElementById('livesEl');
const comboBadge    = document.getElementById('comboBadge');
const bossBarWrap   = document.getElementById('bossBarWrap');
const bossBarEl     = document.getElementById('bossBar');
const skillHud      = document.getElementById('skillHud');
const bombCdEl      = document.getElementById('bombCd');
const shieldCdEl    = document.getElementById('shieldCd');
const levelupBanner = document.getElementById('levelupBanner');
const startScreen   = document.getElementById('startScreen');
const gameOverScreen= document.getElementById('gameOverScreen');
const finalScoreEl  = document.getElementById('finalScore');
const bestScoreEl   = document.getElementById('bestScore');
const maxComboEl    = document.getElementById('maxComboEl');
const btnStart      = document.getElementById('btnStart');
const btnRestart    = document.getElementById('btnRestart');

/* ── 캔버스 크기 ── */
const CW = 440;
const CH = () => Math.min(window.innerHeight - 90, 700);
function resizeCanvas() { gc.width = CW; gc.height = CH(); }
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

/* ── 상수 ── */
const SHIP_W       = 44;
const SHIP_H       = 36;
const SHIP_SPD     = 6;
const LIVES_MAX    = 3;
const SPF          = .055;         // score per frame
const BULLET_SPD   = 12;
const BULLET_CD    = 10;           // frames between shots (holding space)
const BOMB_COOLDOWN   = 15 * 60;  // frames
const SHIELD_COOLDOWN = 20 * 60;
const BOSS_EVERY   = 5;            // boss appears every N levels

/* ── 상태 ── */
let state = 'idle';
let score, bestScore=0, level, lives;
let ship, meteors, bullets, particles, items, texts;
let rafId, lastTime;
let spawnTimer, spawnInterval;
let invincibleTimer = 0;
let bulletTimer     = 0;
let shakeFrames     = 0, shakeMag = 0;
let combo=0, maxCombo=0, comboTimer=0;
let bombCd=0, shieldCd=0;
let shieldActive=0;
let boss=null, bossActive=false;
let slowTimer=0;   // slow-motion frames remaining
let laserActive=0; // laser beam frames

const keysDown = {};
document.addEventListener('keydown', e => {
  keysDown[e.code] = true;
  if (['ArrowLeft','ArrowRight','Space'].includes(e.code) && state==='playing') e.preventDefault();
  if (e.code==='KeyZ' && state==='playing') activateBomb();
  if (e.code==='KeyX' && state==='playing') activateShield();
});
document.addEventListener('keyup', e => { keysDown[e.code] = false; });

/* ── 초기화 ── */
function makeShip() {
  return { x: gc.width/2, y: gc.height-60, vx:0, trail:[] };
}
function initGame() {
  score=0; level=1; lives=LIVES_MAX;
  ship=makeShip();
  meteors=[]; bullets=[]; particles=[]; items=[]; texts=[];
  spawnTimer=0; spawnInterval=85;
  invincibleTimer=0; bulletTimer=0;
  shakeFrames=0; shakeMag=0;
  combo=0; maxCombo=0; comboTimer=0;
  bombCd=0; shieldCd=0; shieldActive=0;
  boss=null; bossActive=false;
  slowTimer=0; laserActive=0;
  lastTime=null;
  bossBarWrap.classList.add('hidden');
  updateHUD();
  levelBar.style.width='0%';
}

/* ── HUD ── */
function updateHUD() {
  scoreEl.textContent = Math.floor(score);
  levelEl.textContent = level;
  livesEl.textContent = '♥ '.repeat(lives).trim() || '✕';
  livesEl.style.color = lives<=1 ? '#ff3355' : '';

  // 레벨 바
  const lsc=(level-1)*300, nsc=level*300;
  levelBar.style.width = Math.min(100, ((score-lsc)/(nsc-lsc))*100)+'%';

  // 콤보
  if (combo >= 2) {
    comboBadge.classList.remove('hidden');
    comboBadge.textContent = 'x'+combo;
    comboBadge.classList.remove('comboPop');
    void comboBadge.offsetWidth;
    comboBadge.classList.add('comboPop');
  } else {
    comboBadge.classList.add('hidden');
  }

  // 스킬 쿨다운
  bombCdEl.style.setProperty('--pct', Math.max(0,(1-bombCd/BOMB_COOLDOWN)*100)+'%');
  shieldCdEl.style.setProperty('--pct', Math.max(0,(1-shieldCd/SHIELD_COOLDOWN)*100)+'%');
  bombCdEl.style.background = bombCd>0 ? 'rgba(255,208,96,.2)' : '';
  shieldCdEl.style.background = shieldActive>0 ? 'rgba(0,212,255,.3)' : shieldCd>0 ? 'rgba(0,212,255,.1)' : '';
}

/* ── 레벨 계산 ── */
function calcLevel(sc) { return 1 + Math.floor(sc/300); }

/* ── 화면 진동 ── */
function shake(mag=6, frames=12) { shakeFrames=frames; shakeMag=mag; }

/* ── 운석 생성 ── */
function spawnMeteor(overrideSpeed) {
  const slow = slowTimer > 0 ? 0.45 : 1;
  const size  = 13 + Math.random() * 22;
  const spd   = ((overrideSpeed ?? (3.0 + level * 0.85 + Math.random() * 1.4))) * slow;
  const angle = Math.PI/2 + (Math.random()-.5)*.55;
  meteors.push({
    x: size + Math.random()*(gc.width-size*2),
    y: -size,
    r: size,
    vx: Math.cos(angle)*spd*.3,
    vy: Math.sin(angle)*spd,
    rot: Math.random()*Math.PI*2,
    rotSpd: (.01+Math.random()*.04)*(Math.random()<.5?1:-1),
    col: ['#cc5500','#aa3300','#dd7700','#ff9944'][Math.floor(Math.random()*4)],
    hp: Math.ceil(size/14),   // 큰 운석은 HP 있음
    craters: Array.from({length:2+Math.floor(Math.random()*3)}, ()=>({
      ox:(Math.random()-.5)*size*.9, oy:(Math.random()-.5)*size*.9,
      r:2+Math.random()*(size*.25)
    })),
    isBoss: false,
  });
}

/* ── 보스 생성 ── */
function spawnBoss() {
  bossActive = true;
  const slow = slowTimer>0 ? 0.45 : 1;
  boss = {
    x: gc.width/2, y: -60, r: 55,
    vx: 1.2*(Math.random()<.5?1:-1), vy: 1.6*slow,
    rot: 0, rotSpd: .008,
    hp: 30 + level*8, maxHp: 30 + level*8,
    col: '#ff3355',
    phase: 0,     // 0=入場, 1=戦闘
    shootTimer: 0, shootInterval: 55,
    bounceY: gc.height*.35,
    craters: Array.from({length:6}, ()=>({
      ox:(Math.random()-.5)*80, oy:(Math.random()-.5)*80,
      r:5+Math.random()*14
    })),
    isBoss: true,
  };
  bossBarWrap.classList.remove('hidden');
  bossBarEl.style.width='100%';
  spawnText(gc.width/2, gc.height/2-40, '⚠ BOSS ⚠', '#ff3355', 32, 120);
  shake(8, 20);
}

/* ── 아이템 드롭 ── */
const ITEM_TYPES = ['shield','laser','bomb','slow'];
function maybeDropItem(x, y) {
  if (Math.random() > 0.22) return;
  const type = ITEM_TYPES[Math.floor(Math.random()*ITEM_TYPES.length)];
  const cols  = {shield:'#00d4ff', laser:'#ff3355', bomb:'#ffd060', slow:'#00ff88'};
  items.push({ x, y, vy:1.8, r:11, type, col:cols[type], t:0 });
}

/* ── 총알 발사 ── */
function fireBullet() {
  bullets.push({ x:ship.x, y:ship.y-SHIP_H/2, vy:-BULLET_SPD, r:4, life:1 });
  // 레벨 높으면 산탄
  if (level >= 5) {
    bullets.push({ x:ship.x-12, y:ship.y-SHIP_H/2+6, vy:-BULLET_SPD*.92, vx:-1.5, r:3, life:1 });
    bullets.push({ x:ship.x+12, y:ship.y-SHIP_H/2+6, vy:-BULLET_SPD*.92, vx: 1.5, r:3, life:1 });
  }
  if (level >= 9) {
    bullets.push({ x:ship.x-24, y:ship.y, vy:-BULLET_SPD*.8, vx:-2.5, r:3, life:1 });
    bullets.push({ x:ship.x+24, y:ship.y, vy:-BULLET_SPD*.8, vx: 2.5, r:3, life:1 });
  }
}

/* ── 스킬: 핵폭탄 ── */
function activateBomb() {
  if (bombCd > 0) return;
  bombCd = BOMB_COOLDOWN;
  shake(14, 30);
  // 화면 플래시
  spawnExplosion(gc.width/2, gc.height/2, '#ffd060', 80);
  meteors.forEach(m => { spawnExplosion(m.x, m.y, m.col, 12); });
  if (boss) {
    const dmg = Math.floor(boss.maxHp * .35);
    boss.hp -= dmg;
    spawnText(boss.x, boss.y-60, '-'+dmg, '#ffd060', 22, 50);
    if (boss.hp <= 0) killBoss();
  }
  meteors = [];
  addScore(300 + level*50, gc.width/2, gc.height/2);
  spawnText(gc.width/2, gc.height/2-60, '핵폭탄!!', '#ffd060', 28, 70);
}

/* ── 스킬: 실드 ── */
function activateShield() {
  if (shieldCd > 0 || shieldActive > 0) return;
  shieldActive = 240; // 4초
  shieldCd = SHIELD_COOLDOWN;
  spawnText(ship.x, ship.y-50, 'SHIELD ON', '#00d4ff', 18, 50);
}

/* ── 아이템 적용 ── */
function applyItem(item) {
  if (item.type==='shield')  { shieldActive=240; shieldCd=SHIELD_COOLDOWN; spawnText(item.x, item.y-20,'실드!','#00d4ff',18,50); }
  if (item.type==='laser')   { laserActive=180; spawnText(item.x, item.y-20,'레이저!','#ff3355',18,50); }
  if (item.type==='bomb')    { activateBomb(); }
  if (item.type==='slow')    { slowTimer=300; spawnText(item.x, item.y-20,'SLOW!','#00ff88',18,50); }
}

/* ── 보스 처치 ── */
function killBoss() {
  spawnExplosion(boss.x, boss.y, '#ff3355', 60);
  spawnExplosion(boss.x, boss.y, '#ffd060', 40);
  spawnExplosion(boss.x, boss.y, '#00d4ff', 30);
  shake(16, 40);
  addScore(2000 + level*200, boss.x, boss.y);
  spawnText(boss.x, boss.y, 'BOSS DESTROYED!', '#ffd060', 24, 100);
  boss = null; bossActive = false;
  bossBarWrap.classList.add('hidden');
  lives = Math.min(LIVES_MAX, lives+1); // 목숨 하나 회복
  spawnText(gc.width/2, gc.height/2+40,'♥ 목숨 +1','#ff3355',18,60);
}

/* ── 점수 추가 ── */
function addScore(base, x, y) {
  const mul = combo >= 10 ? 4 : combo >= 5 ? 2.5 : combo >= 2 ? 1.5 : 1;
  const earned = Math.round(base * mul);
  score += earned;
  spawnText(x, y-20, '+'+earned, mul>1?'#ffd060':'#00d4ff', 16, 40);
}

/* ── 콤보 ── */
function hitCombo() {
  combo++;
  if (combo > maxCombo) maxCombo = combo;
  comboTimer = 120;
}

/* ── 플로팅 텍스트 ── */
function spawnText(x, y, str, col, size, life) {
  texts.push({ x, y, str, col, size: size||16, life: life||40, maxLife: life||40 });
}

/* ── 파티클 ── */
function spawnExplosion(x, y, col, count=16) {
  for (let i=0; i<count; i++) {
    const a = Math.random()*Math.PI*2, spd = 1.5+Math.random()*5;
    particles.push({ x, y, vx:Math.cos(a)*spd, vy:Math.sin(a)*spd,
      r:2+Math.random()*5, col, opa:1, life:1, decay:.025+Math.random()*.04 });
  }
}

/* ── 충돌 ── */
function circleMet(m, bx, by, br) {
  const dx=m.x-bx, dy=m.y-by;
  return dx*dx+dy*dy < (m.r+br)*(m.r+br);
}
function circleShip(m) {
  return circleMet(m, ship.x, ship.y, SHIP_W*.35);
}

/* ══════════ 그리기 ══════════ */

function drawShip() {
  if (invincibleTimer>0 && Math.floor(invincibleTimer/5)%2===0) return;
  const s = ship;
  gct.save(); gct.translate(s.x, s.y);

  // 실드 버블
  if (shieldActive>0) {
    const sa = .35+.2*Math.sin(Date.now()*.008);
    gct.save();
    gct.globalAlpha=sa;
    gct.strokeStyle='#00d4ff'; gct.lineWidth=3;
    gct.shadowColor='#00d4ff'; gct.shadowBlur=20;
    gct.beginPath(); gct.arc(0,0,SHIP_W*.72,0,Math.PI*2); gct.stroke();
    gct.restore();
  }

  // 레이저 빔
  if (laserActive>0) {
    gct.save();
    gct.globalAlpha = .7+.3*Math.sin(Date.now()*.03);
    gct.strokeStyle='#ff3355'; gct.lineWidth=4;
    gct.shadowColor='#ff3355'; gct.shadowBlur=18;
    gct.beginPath(); gct.moveTo(0,-SHIP_H/2); gct.lineTo(0,-gc.height); gct.stroke();
    gct.restore();
  }

  // 엔진 불꽃
  const fH = 10+Math.random()*14;
  const fg = gct.createLinearGradient(0,0,0,fH+12);
  fg.addColorStop(0,'#00d4ff'); fg.addColorStop(.4,'#a020f0'); fg.addColorStop(1,'transparent');
  gct.globalAlpha=.9; gct.fillStyle=fg;
  gct.beginPath(); gct.moveTo(-7,6); gct.lineTo(0,6+fH); gct.lineTo(7,6); gct.fill();

  // 본체
  gct.globalAlpha=1;
  const bg = gct.createLinearGradient(-SHIP_W/2,0,SHIP_W/2,0);
  bg.addColorStop(0,'#1a0050'); bg.addColorStop(.5,'#3800c0'); bg.addColorStop(1,'#1a0050');
  gct.fillStyle=bg; gct.strokeStyle='#00d4ff'; gct.lineWidth=1.5;
  gct.shadowColor='#00d4ff'; gct.shadowBlur=14;
  gct.beginPath();
  gct.moveTo(0,-SHIP_H/2); gct.lineTo(SHIP_W/2,SHIP_H/2);
  gct.lineTo(SHIP_W/3,SHIP_H/4); gct.lineTo(-SHIP_W/3,SHIP_H/4);
  gct.lineTo(-SHIP_W/2,SHIP_H/2); gct.closePath();
  gct.fill(); gct.stroke();

  // 조종석
  gct.beginPath(); gct.ellipse(0,-4,6,9,0,0,Math.PI*2);
  const cg = gct.createRadialGradient(-2,-6,1,0,-4,9);
  cg.addColorStop(0,'rgba(160,255,255,.9)'); cg.addColorStop(1,'rgba(0,100,200,.2)');
  gct.fillStyle=cg; gct.shadowBlur=0; gct.fill();

  gct.restore();

  // 트레일
  ship.trail.forEach((pt,i)=>{
    const a=(i/ship.trail.length)*.28;
    gct.save(); gct.globalAlpha=a;
    gct.fillStyle='#a020f0'; gct.shadowColor='#a020f0'; gct.shadowBlur=8;
    gct.beginPath(); gct.arc(pt.x,pt.y,3*(i/ship.trail.length),0,Math.PI*2); gct.fill();
    gct.restore();
  });
}

function drawMeteor(m) {
  gct.save(); gct.translate(m.x, m.y); gct.rotate(m.rot);
  gct.shadowColor = m.isBoss ? '#ff1133' : '#ff6600';
  gct.shadowBlur  = m.isBoss ? 30+Math.random()*10 : 18+Math.random()*6;

  const mg = gct.createRadialGradient(-m.r*.3,-m.r*.3,m.r*.1,0,0,m.r);
  mg.addColorStop(0, m.isBoss?'#ff8888':'#ffbb55');
  mg.addColorStop(.4, m.col);
  mg.addColorStop(1,'#220800');
  gct.fillStyle=mg;
  gct.beginPath();
  const pts=m.isBoss?14:9;
  for(let i=0;i<pts;i++){
    const ang=(Math.PI*2/pts)*i;
    const r=m.r*(.72+.28*Math.sin(i*2.3+m.rot*3));
    const px=Math.cos(ang)*r, py=Math.sin(ang)*r;
    i===0?gct.moveTo(px,py):gct.lineTo(px,py);
  }
  gct.closePath(); gct.fill();

  // HP 바 (보스 or 큰 운석)
  if (m.isBoss) {
    gct.shadowBlur=0;
    gct.fillStyle='rgba(0,0,0,.5)';
    gct.fillRect(-m.r,-m.r-14,m.r*2,6);
    gct.fillStyle='#ff3355';
    gct.fillRect(-m.r,-m.r-14,(m.r*2)*(m.hp/m.maxHp),6);
  }

  m.craters.forEach(c=>{
    gct.beginPath(); gct.arc(c.ox,c.oy,c.r,0,Math.PI*2);
    gct.fillStyle='rgba(0,0,0,.4)'; gct.shadowBlur=0; gct.fill();
    gct.strokeStyle='rgba(255,180,100,.25)'; gct.lineWidth=.8; gct.stroke();
  });
  gct.restore();

  // 꼬리
  gct.save(); gct.translate(m.x,m.y);
  const tl=m.r*(m.isBoss?2.5:1.8);
  const tg=gct.createLinearGradient(0,0,0,-tl);
  tg.addColorStop(0,m.isBoss?'rgba(255,20,60,.7)':'rgba(255,120,0,.6)');
  tg.addColorStop(.5,'rgba(255,60,0,.2)'); tg.addColorStop(1,'transparent');
  gct.fillStyle=tg; gct.globalAlpha=.75;
  gct.beginPath(); gct.ellipse(0,-m.r,m.r*(m.isBoss?.6:.4),tl,0,0,Math.PI*2); gct.fill();
  gct.restore();
}

function drawBullet(b) {
  gct.save();
  gct.globalAlpha=b.life;
  gct.fillStyle='#00d4ff'; gct.shadowColor='#00d4ff'; gct.shadowBlur=12;
  gct.beginPath(); gct.ellipse(b.x,b.y,b.r,b.r*2.5,0,0,Math.PI*2); gct.fill();
  gct.restore();
}

function drawItem(item) {
  item.t++;
  const bob = Math.sin(item.t*.08)*4;
  gct.save(); gct.translate(item.x, item.y+bob);
  gct.shadowColor=item.col; gct.shadowBlur=18;
  gct.strokeStyle=item.col; gct.lineWidth=2;
  gct.beginPath(); gct.arc(0,0,item.r,0,Math.PI*2); gct.stroke();

  // 아이콘
  gct.fillStyle=item.col; gct.font=`${item.r}px sans-serif`;
  gct.textAlign='center'; gct.textBaseline='middle';
  const icons={shield:'🛡',laser:'🔴',bomb:'💥',slow:'❄'};
  gct.shadowBlur=0; gct.fillText(icons[item.type]||'★',0,1);
  gct.restore();
}

function drawParticles() {
  particles.forEach(p=>{
    gct.save(); gct.globalAlpha=p.opa;
    gct.fillStyle=p.col; gct.shadowColor=p.col; gct.shadowBlur=p.r*3;
    gct.beginPath(); gct.arc(p.x,p.y,p.r*p.life,0,Math.PI*2); gct.fill();
    gct.restore();
  });
}

function drawTexts() {
  texts.forEach(t=>{
    const a = t.life/t.maxLife;
    gct.save();
    gct.globalAlpha=a;
    gct.fillStyle=t.col; gct.shadowColor=t.col; gct.shadowBlur=10;
    gct.font=`bold ${t.size}px Orbitron,monospace`;
    gct.textAlign='center'; gct.textBaseline='middle';
    gct.fillText(t.str, t.x, t.y - (1-a)*30);
    gct.restore();
  });
}

function drawEdgeGlow() {
  if (lives<=1) {
    const a=.15+.1*Math.sin(Date.now()*.005);
    gct.save(); gct.strokeStyle=`rgba(255,51,85,${a})`; gct.lineWidth=12;
    gct.shadowColor='#ff3355'; gct.shadowBlur=20;
    gct.strokeRect(0,0,gc.width,gc.height); gct.restore();
  }
  if (shieldActive>0) {
    const a=.08+.05*Math.sin(Date.now()*.012);
    gct.save(); gct.strokeStyle=`rgba(0,212,255,${a})`; gct.lineWidth=8;
    gct.shadowColor='#00d4ff'; gct.shadowBlur=16;
    gct.strokeRect(0,0,gc.width,gc.height); gct.restore();
  }
}

/* ══════════ 게임 루프 ══════════ */
function gameLoop(ts) {
  rafId = requestAnimationFrame(gameLoop);
  if (!lastTime) { lastTime=ts; return; }
  lastTime = ts;

  // 화면 진동
  let ox=0, oy=0;
  if (shakeFrames>0) {
    ox=(Math.random()-.5)*shakeMag*2;
    oy=(Math.random()-.5)*shakeMag*2;
    shakeFrames--; if(shakeFrames===0) shakeMag=0;
  }

  gct.clearRect(0,0,gc.width,gc.height);
  gct.save(); gct.translate(ox,oy);

  gct.fillStyle='rgba(2,0,14,.48)';
  gct.fillRect(-10,-10,gc.width+20,gc.height+20);

  drawEdgeGlow();

  /* 우주선 */
  let dx=0;
  if (keysDown['ArrowLeft']||keysDown['KeyA'])  dx-=SHIP_SPD;
  if (keysDown['ArrowRight']||keysDown['KeyD']) dx+=SHIP_SPD;
  ship.vx = ship.vx*.68 + dx*.32;
  ship.x  = Math.max(SHIP_W/2, Math.min(gc.width-SHIP_W/2, ship.x+ship.vx));
  ship.trail.push({x:ship.x, y:ship.y+12});
  if (ship.trail.length>16) ship.trail.shift();

  /* 총알 */
  bulletTimer++;
  if ((keysDown['Space']||keysDown['KeyZ']) && bulletTimer>=BULLET_CD && !keysDown['KeyZ']) {
    fireBullet(); bulletTimer=0;
  }
  // 레이저 아이템: 연속 대미지
  if (laserActive>0) {
    if (bulletTimer>=4) { fireBullet(); bulletTimer=0; }
  }

  /* 점수 & 레벨 */
  const slow = slowTimer>0 ? 0.45 : 1;
  score += SPF;
  const newLv = calcLevel(score);
  if (newLv !== level) {
    level = newLv;
    spawnInterval = Math.max(18, 85-(level-1)*9);
    showLevelUp();
    if (level % BOSS_EVERY === 0 && !bossActive) spawnBoss();
  }

  /* 운석 스폰 (보스 중엔 일반 운석 감소) */
  spawnTimer++;
  const si = bossActive ? Math.max(spawnInterval, 70) : spawnInterval;
  if (spawnTimer >= si) {
    spawnTimer=0;
    const base = 1 + Math.floor((level-1)/2);
    const extra = ((level-1)%2===1 && Math.random()<.65) ? 1 : 0;
    const cnt = Math.min(base+extra, 5);
    for (let i=0;i<cnt;i++) spawnMeteor();
  }

  /* 보스 AI */
  if (boss) {
    boss.rot += boss.rotSpd;
    if (boss.phase===0) {
      boss.y += boss.vy;
      if (boss.y >= boss.bounceY) { boss.phase=1; boss.vy=0; }
    } else {
      // 보스 가로 이동
      boss.x += boss.vx;
      if (boss.x < boss.r || boss.x > gc.width-boss.r) boss.vx*=-1;
      // 보스 발사
      boss.shootTimer++;
      if (boss.shootTimer >= boss.shootInterval) {
        boss.shootTimer=0;
        // 부채꼴 운석 발사
        for (let i=-2;i<=2;i++) {
          const ang = Math.PI/2 + i*.22;
          const spd2 = (2.8+level*.4)*slow;
          meteors.push({
            x:boss.x+Math.cos(ang)*boss.r, y:boss.y+boss.r,
            r:12+Math.random()*8, vx:Math.cos(ang)*spd2*.5, vy:Math.sin(ang)*spd2,
            rot:Math.random()*Math.PI*2, rotSpd:(.01+Math.random()*.03)*(Math.random()<.5?1:-1),
            col:'#ff3355', hp:1,
            craters:[], isBoss:false,
          });
        }
        shake(4,8);
      }
    }
    drawMeteor(boss);
  }

  /* 운석 업데이트 */
  meteors = meteors.filter(m=>{
    m.x += m.vx*(slowTimer>0?.45:1);
    m.y += m.vy*(slowTimer>0?.45:1);
    m.rot += m.rotSpd;

    // 총알 vs 운석
    let shotDown=false;
    bullets = bullets.filter(b=>{
      if (b.dead) return false;
      if (circleMet(m, b.x, b.y, b.r)) {
        m.hp--;
        spawnExplosion(b.x,b.y,m.col,6);
        b.dead=true;
        if(m.hp<=0){
          spawnExplosion(m.x,m.y,m.col,14);
          maybeDropItem(m.x,m.y);
          hitCombo();
          addScore(50+m.r*2, m.x, m.y);
          shotDown=true;
        }
        return false;
      }
      return true;
    });
    if(shotDown) return false;

    // 레이저 vs 운석
    if (laserActive>0 && Math.abs(m.x-ship.x)<m.r+8 && m.y<ship.y) {
      m.hp-=0.08;
      spawnExplosion(m.x,m.y-m.r+10,m.col,2);
      if(m.hp<=0){
        spawnExplosion(m.x,m.y,m.col,14);
        maybeDropItem(m.x,m.y);
        hitCombo(); addScore(60+m.r*2,m.x,m.y);
        return false;
      }
    }

    // 우주선 충돌
    if (invincibleTimer===0 && circleShip(m)) {
      if (shieldActive>0) {
        shieldActive=0;
        spawnExplosion(m.x,m.y,'#00d4ff',20);
        spawnText(ship.x,ship.y-50,'실드 파괴!','#00d4ff',18,50);
        shake(6,12);
        combo=0;
        return false;
      }
      spawnExplosion(m.x,m.y,m.col,20);
      spawnExplosion(ship.x,ship.y,'#00d4ff',12);
      lives--; invincibleTimer=100; combo=0;
      shake(10,18);
      if(lives<=0){ endGame(); return false; }
      return false;
    }

    return m.y < gc.height+m.r+20;
  });

  /* 보스 충돌 (총알) */
  if (boss) {
    bullets = bullets.filter(b=>{
      if(b.dead) return false;
      if(circleMet(boss, b.x, b.y, b.r)){
        boss.hp--; b.dead=true;
        spawnExplosion(b.x,b.y,'#ff3355',5);
        bossBarEl.style.width=Math.max(0,boss.hp/boss.maxHp*100)+'%';
        spawnText(boss.x+(Math.random()-.5)*40, boss.y-50, '-1','#ff3355',13,25);
        if(boss.hp<=0){ hitCombo(); hitCombo(); hitCombo(); killBoss(); }
        return false;
      }
      return true;
    });
    // 보스 vs 우주선
    if (invincibleTimer===0 && boss && circleMet(boss, ship.x, ship.y, SHIP_W*.35)) {
      if(shieldActive>0){ shieldActive=0; shake(8,14); boss.vx*=-1; }
      else {
        spawnExplosion(ship.x,ship.y,'#ff3355',20);
        lives--; invincibleTimer=100; combo=0; shake(12,20);
        if(lives<=0){ endGame(); return; }
      }
    }
  }

  /* 총알 */
  bullets = bullets.filter(b=>{
    if(b.dead) return false;
    b.x += b.vx||0; b.y += b.vy;
    return b.y > -10 && b.x > -10 && b.x < gc.width+10;
  });

  /* 아이템 */
  items = items.filter(item=>{
    item.y += item.vy;
    if (Math.abs(item.x-ship.x)<item.r+SHIP_W/2 && Math.abs(item.y-ship.y)<item.r+SHIP_H/2) {
      applyItem(item); return false;
    }
    drawItem(item);
    return item.y < gc.height+20;
  });

  /* 파티클 */
  particles = particles.filter(p=>{
    p.x+=p.vx; p.y+=p.vy; p.vx*=.92; p.vy*=.92;
    p.life-=p.decay; p.opa=p.life;
    return p.life>0;
  });

  /* 텍스트 */
  texts = texts.filter(t=>{ t.life--; return t.life>0; });

  /* 타이머 */
  if (invincibleTimer>0) invincibleTimer--;
  if (bombCd>0) bombCd--;
  if (shieldCd>0) shieldCd--;
  if (shieldActive>0) shieldActive--;
  if (laserActive>0) laserActive--;
  if (slowTimer>0) slowTimer--;
  if (comboTimer>0) { comboTimer--; if(comboTimer===0) combo=0; }

  /* 그리기 */
  meteors.forEach(drawMeteor);
  bullets.forEach(drawBullet);
  drawParticles();
  drawTexts();
  drawShip();

  gct.restore();

  updateHUD();
}

/* ── 레벨업 배너 ── */
function showLevelUp() {
  levelupBanner.classList.remove('hidden');
  shake(6,16);
  setTimeout(()=>levelupBanner.classList.add('hidden'), 950);
}

/* ── 게임 종료 ── */
function endGame() {
  state='dead';
  cancelAnimationFrame(rafId);
  if(score>bestScore) bestScore=score;
  finalScoreEl.textContent=Math.floor(score);
  bestScoreEl.textContent=Math.floor(bestScore);
  maxComboEl.textContent=maxCombo;

  spawnExplosion(ship.x,ship.y,'#ff3355',50);
  spawnExplosion(ship.x,ship.y,'#a020f0',35);
  spawnExplosion(ship.x,ship.y,'#00d4ff',25);
  shake(20,40);

  let t=0;
  function deathAnim(){
    gct.clearRect(0,0,gc.width,gc.height);
    gct.fillStyle='rgba(2,0,14,.65)'; gct.fillRect(0,0,gc.width,gc.height);
    particles.forEach(p=>{ p.x+=p.vx; p.y+=p.vy; p.vx*=.9; p.vy*=.9; p.life-=p.decay; p.opa=p.life; });
    particles=particles.filter(p=>p.life>0);
    drawParticles();
    t++;
    if(t<60) requestAnimationFrame(deathAnim);
    else gameOverScreen.classList.remove('hidden');
  }
  deathAnim();
}

/* ── 시작 ── */
function startGame(){
  startScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  levelupBanner.classList.add('hidden');
  initGame();
  state='playing';
  rafId=requestAnimationFrame(gameLoop);
}

btnStart.addEventListener('click', startGame);
btnRestart.addEventListener('click', startGame);
document.addEventListener('keydown', e=>{
  if((e.code==='Enter')&&state!=='playing') startGame();
});
