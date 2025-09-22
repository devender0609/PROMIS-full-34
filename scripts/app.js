
const COLORS = { PF:'#2563eb', PI:'#ef4444', F:'#8b5cf6', A:'#f59e0b', D:'#10b981', SR:'#db2777' };
const DOMAINS=[
  {key:'PF', name:'Physical Function', pos:true},
  {key:'PI', name:'Pain Interference', pos:false},
  {key:'F',  name:'Fatigue', pos:false},
  {key:'A',  name:'Anxiety', pos:false},
  {key:'D',  name:'Depression', pos:false},
  {key:'SR', name:'Ability to Participate in Social Roles', pos:true},
];
const $ = s => document.querySelector(s);
function normKey(k){ return (k||'').toString().trim().toUpperCase(); }
function shuffle(a){ return a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(p=>p[1]); }
function scaleToT(avg){ return 20 + ((avg - 1) / 4) * 60; }

let CROSSWALK=null;
async function loadCrosswalk(){ const r=await fetch('models/crosswalk.json',{cache:'no-store'}); CROSSWALK=await r.json(); }
function mapT(key, t){
  const m = CROSSWALK.models[key];
  let x = t;
  if (m.reverse_input) x = 100 - x;
  const xs = m.x, ys = m.y;
  if (x<=xs[0]) return ys[0];
  if (x>=xs[xs.length-1]) return ys[ys.length-1];
  let i=0; while(!(x>=xs[i] && x<=xs[i+1])) i++;
  const v = ys[i] + (ys[i+1]-ys[i]) * ((x-xs[i])/(xs[i+1]-xs[i]));
  return Math.max(m.clip_min||20, Math.min(m.clip_max||80, v));
}

const BANK=[
  {d:'PF', t:'Are you able to go up and down stairs at a normal pace?'},
  {d:'PF', t:'Are you able to carry a laundry basket up a flight of stairs?'},
  {d:'PI', t:'In the past 7 days, how much did pain interfere with your day-to-day activities?'},
  {d:'PI', t:'In the past 7 days, how much did pain interfere with your enjoyment of social activities?'},
  {d:'F',  t:'In the past 7 days, how fatigued did you feel?'},
  {d:'F',  t:'In the past 7 days, did you run out of energy?'},
  {d:'F',  t:'In the past 7 days, I felt tired.'},
  {d:'A',  t:'In the past 7 days, I felt fearful.'},
  {d:'A',  t:'In the past 7 days, I felt uneasy.'},
  {d:'A',  t:'In the past 7 days, I felt nervous.'},
  {d:'D',  t:'In the past 7 days, I felt hopeless.'},
  {d:'D',  t:'In the past 7 days, I felt depressed.'},
  {d:'D',  t:'In the past 7 days, I felt sad.'},
  {d:'SR', t:'I was able to keep up with my usual social activities with family and friends.'},
  {d:'SR', t:'I was able to participate in work or school responsibilities as needed.'},
  {d:'SR', t:'I could participate fully in my usual roles at work or school.'}
];
function pickPlan(){
  const target={A:3,D:3,F:3,PI:2,PF:2,SR:1};
  const by={A:[],D:[],F:[],PI:[],PF:[],SR:[]};
  shuffle(BANK).forEach(q=>{ const dk=normKey(q.d); if(by[dk]) by[dk].push({d:dk, t:q.t}); });
  let out=[]; Object.entries(target).forEach(([k,c])=>out=out.concat((by[k]||[]).slice(0,c)));
  return shuffle(out).slice(0,14);
}

let plan=[], idx=0, responses=[];
function renderQ(){
  const q=plan[idx]; if(!q){ finish(); return; }
  $('#qtext').textContent=q.t;
  const ans=$('#answers'); ans.innerHTML='';
  const sets={
    PF:[['Unable',1],['Mostly unable',2],['Sometimes able',3],['Mostly able',4],['Completely able',5]],
    PI:[['Not at all',5],['A little bit',4],['Somewhat',3],['Quite a bit',2],['Very much',1]],
    F:[['Not at all',1],['A little',2],['Somewhat',3],['Quite a bit',4],['Very much',5]],
    A:[['Never',1],['Rarely',2],['Sometimes',3],['Often',4],['Always',5]],
    D:[['Never',1],['Rarely',2],['Sometimes',3],['Often',4],['Always',5]],
    SR:[['Unable',1],['Mostly unable',2],['Sometimes able',3],['Mostly able',4],['Completely able',5]]
  };
  (sets[q.d]||[]).forEach(([label,v])=>{
    const b=document.createElement('button'); b.className='opt'; b.textContent=label;
    b.onclick=()=>{
      responses.push({d:q.d,v});
      idx++;
      const pct = Math.min(100, Math.round((idx/plan.length)*100));
      $('#prog').textContent=pct+'%';
      if(idx>=plan.length) finish(); else renderQ();
    };
    ans.appendChild(b);
  });
}

function computeOurT(){
  const by={PF:[],PI:[],F:[],A:[],D:[],SR:[]};
  responses.forEach(r=>{ const k=normKey(r.d); if(by[k]) by[k].push(r.v); });
  const T={};
  DOMAINS.forEach(dom=>{
    const arr=by[dom.key];
    if(!arr.length) T[dom.key]=50;
    else { const avg=arr.reduce((a,b)=>a+b,0)/arr.length; const v=dom.pos?avg:(6-avg); T[dom.key]=scaleToT(v); }
  });
  return T;
}
function computeFinal(){
  const ours = computeOurT();
  const final={};
  Object.keys(ours).forEach(k=> final[k] = mapT(k, ours[k]) );
  return final;
}

function finish(){
  const now=new Date();
  const T = computeFinal();
  const keyHist='promis_history';
  const local=JSON.parse(localStorage.getItem(keyHist)||'[]');
  local.push({t:now.toISOString(), scores:T});
  localStorage.setItem(keyHist, JSON.stringify(local));
  localStorage.setItem('promis_last_result', JSON.stringify({t:now.toISOString(), sid:'PROMIS-'+now.getTime(), scores:T}));
  location.href='results.html';
}

(async function init(){
  await loadCrosswalk();
  plan = pickPlan(); idx=0; responses=[];
  document.getElementById('prog').textContent='0%';
  renderQ();
})(); 
