"use strict";
const M=["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
const MF=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const $=s=>document.querySelector(s);
const uid=()=>Math.random().toString(36).slice(2,10);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const brl=v=>(Math.abs(v)<.005?0:v).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const pc=v=>(v*100).toLocaleString("pt-BR",{maximumFractionDigits:1})+"%";
const num=s=>{if(typeof s==="number")return s;s=String(s).replace(/[^\d,.-]/g,"");if(s.includes(","))s=s.replace(/\./g,"").replace(",",".");else if(/^-?\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,"");const v=parseFloat(s);return isFinite(v)?Math.round(v*100)/100:0};
const fmtN=v=>v?v.toLocaleString("pt-BR",{maximumFractionDigits:2,useGrouping:false}):"";
const sum=a=>a.reduce((x,y)=>x+y,0);
const day=s=>{const d=Math.round(num(s));return d>=1&&d<=31?d:""};

function defaults(){
 const mk=(name,type,list)=>({id:uid(),name,type,items:list.split(";").map(s=>{const o=s.endsWith("*");return{id:uid(),name:o?s.slice(0,-1):s,custo:o?"O":"V",venc:""}})});
 return{rule:{o:50,v:30,i:20},cats:[
 mk("Receitas","rec","Salário;Renda extra;Trabalho autônomo;Rendas variáveis;Outros"),
 mk("Investimentos","inv","Reserva de Segurança;Investimentos Renda Fixa;Investimentos Renda Variável;Educação;Outros"),
 mk("Moradia","desp","Financiamento*;Entrada*;Condomínio*;Luz*;Gás*;Internet*;IPTU*;Telefone*;Seguro residencial*;Faxina;Outros"),
 mk("Transporte","desp","Gasolina*;Manutenção*;IPVA*;Seguro*;Uber / 99;Estacionamento;Lava jato;Outros"),
 mk("Dia a Dia","desp","Supermercado;Padaria;Restaurante dia a dia;Roupas;Limpeza*;Outros"),
 mk("Qualidade de Vida","desp","Delivery;Faculdade*;Streamings*;Cursos*;Material escolar*;Bar / Saídas;Presentes;Outros"),
 mk("Saúde","desp","Plano de Saúde*;Academia*;Médico / Dentista;Remédios;Veterinário / Pet;Seguro de Vida*;Outros"),
 mk("Financeiro","desp","Tarifa bancária*;Seguro de Vida*;Juros / Multa;Dívidas negociadas*;Outros"),
 mk("Férias / Viagens","desp","Passagens;Acomodações;Alimentação;Lembrancinhas;Aluguel de carro;Diversão;Outros"),
 mk("Doação","desp","Doação")],
 cards:[],env:{income:0,follow:true,abs:true,list:[["Prioridade Financeira","i",20,false],["Despesas Obrigatórias","o",50,false],["Alimentação","v",7.5,true],["Dia a Dia - Vida","v",15,true],["Diversão","v",7.5,true],["Doação","v",0,false]].map(a=>({id:uid(),name:a[0],g:a[1],pct:a[2],weekly:a[3]}))}};
}
const emptyPlan=()=>({rec:["Salário","Renda extra"].map(n=>row(n)),pag:["Aluguel / Parcela","Condomínio","Luz","Internet","Telefone"].map(n=>row(n))});
function row(n){return{id:uid(),name:n,day:"",v:Array(12).fill(0)}}

/* ---------- armazenamento ---------- */
let D={cfg:defaults()}; // chaves: cfg, p-AAAA, m-AAAA-MM
const LS="fin-sys-v1";
let col=null,uidAtual=null,dirty=new Set(),emVoo=null,timer=null,writing=false;
const status=t=>$("#st").textContent=t;
const chave=()=>LS+":"+uidAtual;
function local(){try{localStorage.setItem(chave(),JSON.stringify({D,pend:[...dirty,...(emVoo?[emVoo]:[])]}));return true}catch(e){return false}}
function save(...k){D.cfg.stamp=Date.now();k.push("cfg");k.forEach(x=>dirty.add(x));local();status("Salvando…");clearTimeout(timer);timer=setTimeout(flush,700)}
async function flush(){
 if(writing||!col)return;writing=true;const c=col;
 const aviso=setTimeout(()=>status("Sem conexão: guardado no aparelho"),8000);
 try{while(dirty.size&&c===col){const k=dirty.values().next().value;dirty.delete(k);emVoo=k;
  try{if(D[k])await c.doc(k).set(D[k]);else await c.doc(k).delete()}catch(e){dirty.add(k);throw e}finally{emVoo=null}
  if(c===col)local()}
  if(!dirty.size)status("Salvo na nuvem")}catch(e){status("Ainda não enviado: guardado no aparelho")}
 clearTimeout(aviso);writing=false;
}
let sincronizando=false;
async function sync(){
 if(!col||sincronizando||writing)return;sincronizando=true;const c=col;
 try{const snap=await Promise.race([c.get(),new Promise((_,r)=>setTimeout(()=>r(new Error("t")),10000))]);
  if(c===col){const R={};snap.docs.forEach(d=>R[d.id]=d.data());
   const pend=new Set([...dirty,...(emVoo?[emVoo]:[])]);
   pend.forEach(k=>{if(D[k])R[k]=D[k];else delete R[k]});
   if(!R.cfg)R.cfg=D.cfg;
   const esperava=document.body.classList.contains("espera");const mudou=JSON.stringify(R)!==JSON.stringify(D);D=R;local();document.body.classList.remove("espera");
   status("Salvo na nuvem");if((mudou||esperava)&&!$("#dlg").open&&!document.activeElement?.dataset?.c)render();
   if(dirty.size)flush()}
 }catch(e){status("Sem conexão: guardado no aparelho")}
 sincronizando=false;
}
function entrar(user){
 uidAtual=user.uid;D={cfg:defaults()};dirty=new Set();let tinha=false;
 try{const s=JSON.parse(localStorage.getItem(chave()));if(s?.D?.cfg){D=s.D;dirty=new Set(s.pend);tinha=true}}catch(e){}
 col=window.cloud.col(user.uid);document.body.classList.remove("fora");$("#quem").textContent=user.email;NOME=(user.displayName||"").trim();
 status("Carregando…");
 // aparelho novo: só libera a tela depois de baixar os dados, para não sobrescrever a nuvem
 if(tinha){render();sync()}else{document.body.classList.add("espera");$("#main").innerHTML='<div class="card">Carregando seus dados…</div>';baixar()}
}
async function baixar(){await sync();if(!col||!document.body.classList.contains("espera"))return;
 $("#main").innerHTML='<div class="card"><p>Não foi possível carregar seus dados. Verifique a internet.</p><button class="p" data-a="retry">Tentar de novo</button></div>'}
function sair(){tab="painel";view="lista";document.body.classList.remove("espera");col=null;uidAtual=null;D={cfg:defaults()};document.body.classList.add("fora");$("#main").innerHTML="";if($("#dlg").open)$("#dlg").close()}

/* ---------- cálculos ---------- */
const now=new Date();
let NOME="";window.setNome=n=>{NOME=(n||"").trim();if(uidAtual)render()};let Y=new Date().getFullYear(),mon=new Date().getMonth(),tab="painel",view="lista";
const cfg=()=>D.cfg;
const mkey=(y,m)=>`m-${y}-${String(m+1).padStart(2,"0")}`;
const entries=(y=Y,m=mon)=>D[mkey(y,m)]?.e||[];
const plan=(y=Y)=>D["p-"+y]||(D["p-"+y]=emptyPlan());
const items=()=>cfg().cats.flatMap(c=>c.items.map(i=>({...i,cat:c})));
function calc(m,y=Y){
 const by={};entries(y,m).forEach(e=>by[e.item]=(by[e.item]||0)+e.val);
 const r={by,rec:0,inv:0,desp:0,o:0,v:0,cats:{},co:{}};
 cfg().cats.forEach(c=>{let t=0,ob=0;c.items.forEach(i=>{const x=by[i.id]||0;t+=x;if(c.type==="desp"){if(i.custo==="O"){r.o+=x;ob+=x}else r.v+=x}});r.cats[c.id]=t;r.co[c.id]=ob;r[c.type]+=t});
 r.res=r.rec-r.inv-r.desp;return r;
}
function year(){const ms=M.map((_,m)=>calc(m));const r={ms,rec:0,inv:0,desp:0,o:0,v:0,res:0,cats:{},co:{},by:{}};
 ms.forEach(x=>{for(const k of["rec","inv","desp","o","v","res"])r[k]+=x[k];for(const k of["cats","co","by"])for(const i in x[k])r[k][i]=(r[k][i]||0)+x[k][i]});
 r.n=ms.filter(x=>x.rec>0).length;return r}
const ym=s=>{const[a,b]=s.split("-").map(Number);return a*12+b-1};
const skipKey=(y,m)=>`${y}-${String(m+1).padStart(2,"0")}`;
const buyAt=(b,y,m)=>{const d=y*12+m-ym(b.start);return d>=0&&(b.n===0||d<b.n)&&!(b.skip||[]).includes(skipKey(y,m))?b.value:0};
const cardAt=(c,y,m)=>sum(c.buys.map(b=>buyAt(b,y,m)));
function planTot(m){const p=plan();const rec=sum(p.rec.map(r=>r.v[m])),fix=sum(p.pag.map(r=>r.v[m])),card=sum(cfg().cards.map(c=>cardAt(c,Y,m)));const dest=rec*cfg().rule.o/100;return{rec,fix,card,pag:fix+card,dest,saldo:dest-fix-card,livre:rec-fix-card}}
const col_=i=>`var(--c${i%9})`;

const RULES=[[50,30,20,"Equilibrada"],[60,30,10,"Mais folga nas obrigatórias"],[60,20,20,"Foco em investir"],[60,40,0,"Sem reserva"],[70,20,10,"Orçamento apertado"],[70,30,0,"Sem reserva"],[80,10,10,"Fase de ajuste"],[40,30,30,"Acelerar patrimônio"]];
const rname=r=>`${r.o}/${r.v}/${r.i}`;
function ruleSelect(){const R=cfg().rule,hit=RULES.some(p=>p[0]===R.o&&p[1]===R.v&&p[2]===R.i);
 return`<select data-rule aria-label="Regra do orçamento">${RULES.map(p=>`<option value="${p.slice(0,3)}" ${p[0]===R.o&&p[1]===R.v&&p[2]===R.i?"selected":""}>${p[0]}/${p[1]}/${p[2]} · ${p[3]}</option>`).join("")}${hit?"":`<option value="atual" selected>${rname(R)} · Minha regra</option>`}<option value="custom">Personalizada…</option></select>`}
const ruleHero=()=>{const R=cfg().rule;return`<div class="card rule"><div class="row sp"><div><h2>Sua regra</h2><span class="mut">Tudo no sistema segue esta escolha</span></div>${ruleSelect()}</div><div class="split"><i style="flex:${R.o};background:var(--c0)"></i><i style="flex:${R.v};background:var(--c1)"></i><i style="flex:${R.i};background:var(--c2)"></i></div><div class="trio"><div><b style="color:var(--c0)">${R.o}%</b><small>Obrigatórias</small></div><div><b style="color:var(--c1)">${R.v}%</b><small>Dia a dia</small></div><div><b style="color:var(--c2)">${R.i}%</b><small>Reserva e investimentos</small></div></div></div>`};
function customRule(){const R=cfg().rule;modal("Regra personalizada",[{n:"o",l:"Despesas obrigatórias (%)",im:"decimal",v:R.o},{n:"v",l:"Despesas do dia a dia (%)",im:"decimal",v:R.v},{n:"i",l:"Reserva e investimentos (%)",im:"decimal",v:R.i}],f=>{const o=num(f.o),v=num(f.v),i=num(f.i);if(Math.min(o,v,i)<0||Math.abs(o+v+i-100)>.001)return`A soma está em ${fmtN(o+v+i)||0}%. Precisa fechar 100%.`;cfg().rule={o,v,i};if(cfg().env.follow)normFollow();save()})}
function tips(x){const R=cfg().rule;if(!x.rec)return"";const t=[];
 const a=x.o-x.rec*R.o/100,b=x.v-x.rec*R.v/100,c=x.rec*R.i/100-x.inv;
 t.push(a>.005?["bad",`Obrigatórias ${brl(a)} acima do limite de ${R.o}%.`]:["ok",`Obrigatórias dentro dos ${R.o}%. Margem de ${brl(-a)}.`]);
 t.push(b>.005?["bad",`Dia a dia ${brl(b)} acima do limite de ${R.v}%.`]:["ok",`Você ainda pode gastar ${brl(-b)} no dia a dia (${R.v}%).`]);
 if(R.i)t.push(c>.005?["warn",`Faltam ${brl(c)} para guardar os ${R.i}% da regra.`]:["ok",`Meta de ${R.i}% para reserva e investimentos atingida.`]);
 else t.push(["warn",`A regra ${rname(R)} não separa nada para reserva. Considere guardar uma parte.`]);
 return t.map(m=>`<div class="tip ${m[0]}">${m[1]}</div>`).join("")}

/* ---------- gráficos ---------- */
function donut(data,label){
 data=data.filter(d=>d[1]>0);const t=sum(data.map(d=>d[1]));
 if(!t)return`<p class="mut">Sem valores ainda. Adicione lançamentos para ver o gráfico.</p>`;
 let a=0;const s=data.map((d,i)=>{const f=d[1]/t*100,o=`<circle r="70" cx="90" cy="90" fill="none" stroke="${col_(d[2]??i)}" stroke-width="30" pathLength="100" stroke-dasharray="${f} ${100-f}" stroke-dashoffset="${-a}" transform="rotate(-90 90 90)"><title>${esc(d[0])}: ${brl(d[1])}</title></circle>`;a+=f;return o}).join("");
 return`<svg width="180" height="180" viewBox="0 0 180 180" style="margin:auto" role="img" aria-label="${label}">${s}</svg>`+data.map((d,i)=>`<div class="row sp mut"><span class="leg" style="margin:0"><span style="--k:${col_(d[2]??i)}">${esc(d[0])}</span></span><span>${brl(d[1])} · ${pc(d[1]/t)}</span></div>`).join("");
}
function cols(series,label){
 const max=Math.max(1,...series.flatMap(s=>s[1])),W=600,H=210,bw=(W-50)/12,w=(bw-6)/series.length;
 let s="";for(let g=0;g<=4;g++){const y=180-g*42;s+=`<line x1="46" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="42" y="${y+4}" text-anchor="end">${(max*g/4).toLocaleString("pt-BR",{notation:"compact",maximumFractionDigits:1})}</text>`}
 M.forEach((m,i)=>{series.forEach((x,j)=>{const h=Math.max(0,x[1][i])/max*168;s+=`<rect x="${50+i*bw+j*w}" y="${180-h}" width="${w-1}" height="${h}" fill="${col_(x[2])}"><title>${m} · ${x[0]}: ${brl(x[1][i])}</title></rect>`});s+=`<text x="${50+i*bw+(bw-6)/2}" y="198" text-anchor="middle">${m}</text>`});
 return`<div class="scroll"><svg style="min-width:480px" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${s}</svg></div><div class="leg">${series.map(x=>`<span style="--k:${col_(x[2])}">${x[0]}</span>`).join("")}</div>`;
}
const bar=(f,c)=>`<div class="bar"><i style="width:${Math.min(100,Math.max(0,f*100))}%;background:${c}"></i></div>`;
const kpis=a=>`<div class="kpis">${a.map(k=>`<div class="kpi"><small>${k[0]}</small><b class="${k[2]||""}">${k[1]}</b></div>`).join("")}</div>`;
function method(x){
 const R=cfg().rule;const L=[["Obrigatórias",R.o,x.o,false],["Variáveis (dia a dia)",R.v,x.v,false],["Investimentos / reserva",R.i,x.inv,true]];
 return`<div class="card"><h2>Sua regra ${rname(R)}</h2>`+L.map(([n,p,val,min])=>{const a=x.rec?val/x.rec:0,good=min?a>=p/100-1e-9:a<=p/100+1e-9;return`<div class="row sp"><span>${n}</span><span class="${x.rec?(good?"ok":"bad"):"mut"}">${pc(a)} de ${p}%</span></div>${bar(p?a/(p/100):a?1:0,x.rec&&!good?"var(--bad)":"var(--pri)")}<div class="mut" style="margin:-6px 0 10px">${brl(val)} · ideal ${min?"mínimo":"máximo"} ${brl(x.rec*p/100)}</div>`}).join("")+diagMsg(x)+tips(x)+`</div>`;
}
function diagMsg(x){
 if(!x.rec)return`<p class="mut">Lance as receitas para ver o diagnóstico.</p>`;
 const c=(x.o+x.v)/x.rec*100,lim=cfg().rule.o+cfg().rule.v;
 const[cl,t]=c<lim+4?["ok","Parabéns! Você está mantendo um equilíbrio financeiro."]:c<lim+11?["warn","Atenção, sua renda está comprometida, você está a um passo do desequilíbrio financeiro!"]:["bad","CUIDADO! Sua renda está muito comprometida. Reveja suas despesas para evitar o endividamento."];
 return`<p style="margin:0"><b>Comprometimento de renda: ${pc(c/100)}</b><br><span class="${cl}">${t}</span></p>`;
}
const catData=x=>cfg().cats.filter(c=>c.type==="desp").map((c,i)=>[c.name,x.cats[c.id]||0,i]);
function summary(x){return kpis([["Receitas",brl(x.rec)],["Investimentos",brl(x.inv)+(x.rec?` <span class="mut">${pc(x.inv/x.rec)}</span>`:"")],["Despesas",brl(x.desp)],["Resultado",brl(x.res),x.res<0?"bad":"ok"]])}

/* ---------- telas ---------- */
const V={};
const fold=(t,h)=>`<details class="card"><summary>${t}</summary>${h}</details>`;
const hero=(label,res,x)=>`<div class="hero"><small>${label}</small><strong class="${res<0?"bad":"ok"}">${brl(res)}</strong><div class="tri"><div><small>Entrou</small><b class="ok">${brl(x.rec)}</b></div><div><small>Saiu</small><b class="bad">${brl(x.desp)}</b></div><div><small>Guardado</small><b>${brl(x.inv)}</b></div></div><button class="p big" data-a="quick">+ Novo lançamento</button></div>`;
/* ---------- planejado x realizado ---------- */
let cmpMet="desp",rsMode="mes",rsAll=false,dg="mes";
const first=()=>NOME?NOME.split(" ")[0]:"";
const norm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]/g,"");
const nf=v=>Math.abs(v)<.005?"–":v.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
const plMes=m=>{const t=planTot(m);return{rec:t.rec,desp:t.pag,inv:t.rec*cfg().rule.i/100}};
function resumoModel(){
 const p=plan(),CAL=M.map((_,m)=>calc(m)),used=new Set(),Z=()=>Array(12).fill(0);
 const take=(kind,name)=>{const rs=p[kind].filter(r=>!used.has(r.id)&&norm(r.name)===norm(name));rs.forEach(r=>used.add(r.id));return rs};
 const sr=rs=>M.map((_,m)=>sum(rs.map(r=>r.v[m]||0)));
 const groups=[],mk=(k,title,lines)=>{const hasP=lines.some(l=>l.plan);const g={k,title,lines,real:M.map((_,m)=>sum(lines.map(l=>l.real[m]))),plan:hasP?M.map((_,m)=>sum(lines.map(l=>l.plan?l.plan[m]:0))):null};groups.push(g);return g};
 const cats=cfg().cats;
 cats.filter(c=>c.type==="rec").forEach(c=>mk("rec",c.name,c.items.map(i=>({name:i.name,plan:sr(take("rec",i.name)),real:CAL.map(r=>r.by[i.id]||0)}))));
 const extraRec=p.rec.filter(r=>!used.has(r.id));
 if(extraRec.length){const g=groups.find(g=>g.k==="rec");const ls=extraRec.map(r=>({name:r.name,plan:r.v.slice(),real:Z()}));if(g){g.lines.push(...ls);g.plan=M.map((_,m)=>sum(g.lines.map(l=>l.plan?l.plan[m]:0)))}else mk("rec","Receitas planejadas",ls)}
 cats.filter(c=>c.type==="inv").forEach(c=>mk("inv",c.name,c.items.map(i=>({name:i.name,plan:null,real:CAL.map(r=>r.by[i.id]||0)}))));
 cats.filter(c=>c.type==="desp").forEach(c=>mk("desp",c.name,c.items.map(i=>({name:i.name,plan:sr(take("pag",i.name)),real:CAL.map(r=>r.by[i.id]||0)}))));
 const extraP=p.pag.filter(r=>!used.has(r.id));
 if(extraP.length)mk("desp","Planejadas sem item correspondente",extraP.map(r=>({name:r.name,plan:r.v.slice(),real:Z()})));
 if(cfg().cards.length)mk("desp","Cartões de crédito (fatura)",cfg().cards.map(c=>({name:c.name,plan:M.map((_,m)=>cardAt(c,Y,m)),real:Z(),card:true})));
 const tot={};["rec","inv","desp"].forEach(k=>{const g=groups.filter(g=>g.k===k);tot[k]={plan:M.map((_,m)=>sum(g.map(x=>x.plan?x.plan[m]:0))),real:M.map((_,m)=>sum(g.map(x=>x.real[m])))}});
 tot.inv.plan=M.map((_,m)=>plMes(m).inv);
 tot.res={plan:M.map((_,m)=>tot.rec.plan[m]-tot.desp.plan[m]-tot.inv.plan[m]),real:M.map((_,m)=>tot.rec.real[m]-tot.desp.real[m]-tot.inv.real[m])};
 return{groups,tot}}
const goodDiff=(k,d)=>Math.abs(d)<.005?"":(k==="desp"?d<0:d>0)?"ok":"bad";

function ruleDonut(x){const R=cfg().rule,used=x.o+x.v+x.inv,free=x.rec-used;
 const S=[["Obrigatórias",x.o,"var(--c0)",R.o,0],["Dia a dia",x.v,"var(--c1)",R.v,0],["Reserva e investimentos",x.inv,"var(--c2)",R.i,1]];
 const sl=S.filter(s=>s[1]>0).map(s=>[s[0],s[1],s[2]]);if(x.rec>0&&free>.005)sl.push(["Ainda disponível",free,"var(--c9)"]);
 const t=sum(sl.map(s=>s[1]));
 if(!t)return`<p class="mut">Nada lançado em ${MF[mon]} ainda. Toque em “+ Novo lançamento” para ver o gráfico.</p>`;
 let a=0;const arcs=sl.map(s=>{const f=s[1]/t*100,o=`<circle r="72" cx="100" cy="100" fill="none" stroke="${s[2]}" stroke-width="24" pathLength="100" stroke-dasharray="${Math.max(0,f-.6)} ${100-Math.max(0,f-.6)}" stroke-dashoffset="${-a}" transform="rotate(-90 100 100)"><title>${esc(s[0])}: ${brl(s[1])}</title></circle>`;a+=f;return o}).join("");
 const big=x.rec>0?pc(used/x.rec):brl(used),sub=x.rec>0?"da renda usada":"lançado";
 const leg=S.map(([n,v,c,meta,min])=>{const a2=x.rec?v/x.rec:0,good=min?a2>=meta/100-1e-9:a2<=meta/100+1e-9;return`<div class="lg"><i style="background:${c}"></i><div><b>${n}</b><small>${brl(v)}${x.rec?` · ${pc(a2)} da renda · meta ${meta}%`:""}</small></div>${x.rec?`<em class="${good?"ok":"bad"}">${good?"✓":"!"}</em>`:""}</div>`}).join("")+(x.rec>0&&free>.005?`<div class="lg"><i style="background:var(--c9)"></i><div><b>Ainda disponível</b><small>${brl(free)} · ${pc(free/x.rec)} da renda</small></div></div>`:"")+(x.rec>0&&free<-.005?`<p class="bad" style="margin:8px 0 0">Você gastou ${brl(-free)} a mais do que recebeu em ${MF[mon]}.</p>`:"");
 return`<div class="pie"><svg viewBox="0 0 200 200" role="img" aria-label="Distribuição do mês pela regra ${rname(R)}">${arcs}<text x="100" y="98" text-anchor="middle" style="font:600 26px 'Playfair Display',serif;fill:var(--ink)">${big}</text><text x="100" y="118" text-anchor="middle" style="font-size:11px">${sub}</text></svg><div class="pl">${leg}</div></div>`}

function cmpMonth(){const p=plMes(mon),r=calc(mon);
 const L=[["Receitas","rec","var(--c0)"],["Despesas","desp","var(--c1)"],["Investimentos (meta da regra)","inv","var(--c3)"]],mx=Math.max(1,...L.flatMap(l=>[p[l[1]],r[l[1]]]));
 return L.map(([n,k,c])=>{const d=r[k]-p[k];return`<div class="cmp"><div class="row sp"><b>${n}</b><span class="${p[k]||r[k]?goodDiff(k,d):"mut"}" style="font-size:12.5px">${p[k]||r[k]?(d>=0?"+ ":"− ")+brl(Math.abs(d)):""}</span></div><div class="cb"><span>Planejado</span><div class="bar"><i style="width:${p[k]/mx*100}%;background:var(--c2)"></i></div><em>${brl(p[k])}</em></div><div class="cb"><span>Realizado</span><div class="bar"><i style="width:${r[k]/mx*100}%;background:${c}"></i></div><em>${brl(r[k])}</em></div></div>`}).join("")+`<p class="mut" style="margin:6px 0 0;font-size:12px">O planejado vem da aba Planejamento. Para investimentos, usa a meta da sua regra sobre a renda planejada.</p>`}

function dayGrid(){const x=calc(mon),es=[...entries()],days=new Date(Y,mon+1,0).getDate();
 return`<p class="mut">Toque no + para lançar naquele item.</p><div class="scroll"><table><tr><th>Item</th>${Array.from({length:days},(_,d)=>`<th>${d+1}</th>`).join("")}<th>Total</th></tr>${cfg().cats.map(c=>`<tr class="t"><td>${esc(c.name)}</td>${"<td></td>".repeat(days)}<td>${brl(x.cats[c.id]||0)}</td></tr>`+c.items.map(i=>`<tr><td><button class="s" data-a="entry" data-item="${i.id}" aria-label="Lançar">+</button> ${esc(i.name)}</td>${Array.from({length:days},(_,d)=>{const v=sum(es.filter(e=>e.item===i.id&&e.day===d+1).map(e=>e.val));return`<td>${v?fmtN(v):""}</td>`}).join("")}<td>${brl(x.by[i.id]||0)}</td></tr>`).join("")).join("")}</table></div>`}

V.painel=()=>{const x=calc(mon),yx=year(),R=cfg().rule,mdl=resumoModel();
 const ban=`<div class="banner"><div class="bn-top"><div><small>Bem-vinda${first()?",":"!"}</small>${first()?`<h2 class="bn-h">${esc(first())}</h2>`:""}<span>Seu painel de ${MF[mon]} de ${Y}</span></div><button class="bn-ghost" data-a="nome">${NOME?"Editar nome":"Informar meu nome"}</button></div><div class="bn-saldo"><small>Saldo de ${MF[mon]}</small><strong class="${x.res<0?"neg":""}">${brl(x.res)}</strong></div><div class="bn-st"><div><small>Entrou</small><b>${brl(x.rec)}</b></div><div class="w"><small>Saiu</small><b>${brl(x.desp)}</b></div><div><small>Guardado</small><b>${brl(x.inv)}</b></div></div><button class="bn-new" data-a="quick">+ Novo lançamento</button></div>`;
 const rowsA=[["Receitas","rec",mdl.tot.rec],["Investimentos","inv",mdl.tot.inv]].concat(mdl.groups.filter(g=>g.k==="desp").map(g=>[g.title,"desp",{plan:g.plan,real:g.real}]));
 const yr=a=>a?sum(a):null,tr=(n,k,o,cls="")=>{const p=yr(o.plan),r=sum(o.real),d=p==null?null:r-p;return`<tr class="${cls}"><td>${esc(n)}</td><td>${p==null?"–":nf(p)}</td><td>${nf(r)}</td><td class="${d==null?"":goodDiff(k,d)}">${d==null?"–":(d>0?"+":"")+nf(d)}</td></tr>`};
 const annual=`<div class="card"><h2>Resumo anual de ${Y}</h2><div class="scroll"><table class="cmpt"><tr><th>Item</th><th>Planejado</th><th>Realizado</th><th>Diferença</th></tr>${rowsA.filter(r=>r[0]==="Receitas"||r[0]==="Investimentos"||yr(r[2].plan)||sum(r[2].real)).map(r=>tr(r[0],r[1],r[2])).join("")}${tr("Total de despesas","desp",mdl.tot.desp,"t")}${tr("Resultado do ano","rec",mdl.tot.res,"t")}</table></div><p class="mut" style="font-size:12px;margin:8px 0 0">Veja o detalhe mês a mês na aba Resumo.</p></div>`;
 const chart=`<div class="card"><h2>Mês a mês em ${Y}</h2>${cols([["Receitas",yx.ms.map(m=>m.rec),0],["Despesas",yx.ms.map(m=>m.desp),1],["Investimentos",yx.ms.map(m=>m.inv),3]],"Receitas, despesas e investimentos por mês")}</div>`;
 const K={rec:["Receitas",0],desp:["Despesas",1],inv:["Investimentos",3]};
 const cmpY=`<div class="card"><div class="row sp" style="margin-bottom:10px"><h2 style="margin:0">Planejado × realizado em ${Y}</h2></div><div class="seg">${Object.keys(K).map(k=>`<button class="${cmpMet===k?"on":""}" data-a="cmp" data-v="${k}">${K[k][0]}</button>`).join("")}</div>${cols([["Planejado",mdl.tot[cmpMet].plan,2],["Realizado",mdl.tot[cmpMet].real,K[cmpMet][1]]],"Planejado e realizado por mês")}</div>`;
 return ban+monthBar()+`<div class="dgrid"><div class="card"><h2>Como seu dinheiro foi distribuído</h2><p class="mut" style="margin-top:-6px">${MF[mon]} · regra ${rname(R)}</p>${ruleDonut(x)}</div><div class="card"><h2>Planejado × realizado em ${MF[mon]}</h2>${cmpMonth()}</div>${annual}${chart}<div class="span2">${cmpY}</div><div>${ruleHero()}</div><div>${method(x)}</div></div>`+
 fold(`Despesas de ${MF[mon]} por categoria`,donut(catData(x),"Despesas do mês por categoria"))+fold(`Ver ${MF[mon]} dia a dia`,dayGrid())};

/* ---------- resumo ---------- */
V.resumo=()=>{const mdl=resumoModel(),mes=rsMode==="mes",nz=l=>(l.plan&&l.plan.some(v=>v))||l.real.some(v=>v);
 const td=v=>v==null?`<td class="mut">–</td>`:`<td>${nf(v)}</td>`,dif=(k,p,r)=>{if(p==null)return`<td class="mut">–</td>`;const d=r-p;return`<td class="${goodDiff(k,d)}">${d>0?"+":""}${nf(d)}</td>`};
 const cells=(k,pl,re)=>mes?td(pl?pl[mon]:null)+td(re[mon])+dif(k,pl?pl[mon]:null,re[mon])+td(pl?sum(pl):null)+td(sum(re)):M.map((_,m)=>td(pl?pl[m]:null)+td(re[m])).join("")+td(pl?sum(pl):null)+td(sum(re));
 const nc=mes?5:26;
 const head=mes?`<tr><th>Item</th><th>Planejado</th><th>Realizado</th><th>Diferença</th><th>Plan. ano</th><th>Real. ano</th></tr>`:`<tr><th rowspan="2">Item</th>${M.map(m=>`<th colspan="2" class="mh">${m}</th>`).join("")}<th colspan="2" class="mh yh">Total ano</th></tr><tr>${M.map(()=>`<th class="sh">Plan.</th><th class="sh">Real.</th>`).join("")}<th class="sh yh">Plan.</th><th class="sh yh">Real.</th></tr>`;
 let body="";
 mdl.groups.forEach(g=>{const ls=g.lines.filter(l=>rsAll||nz(l));if(!ls.length&&!rsAll)return;
  body+=`<tr class="gh k-${g.k}"><td>${esc(g.title)}</td>${"<td></td>".repeat(nc)}</tr>`+ls.map(l=>`<tr><td class="li">${esc(l.name)}${l.card?" <small class='mut'>fatura</small>":""}</td>${cells(g.k,l.plan,l.real)}</tr>`).join("")+`<tr class="gt k-${g.k}"><td>Total ${esc(g.title)}</td>${cells(g.k,g.plan,g.real)}</tr>`});
 const T=(n,k,o,cls)=>`<tr class="gx ${cls}"><td>${n}</td>${cells(k,o.plan,o.real)}</tr>`;
 body+=T("Total de receitas","rec",mdl.tot.rec,"k-rec")+T("Total de investimentos <small>(plan.: meta da regra)</small>","inv",mdl.tot.inv,"k-inv")+T("Total de despesas","desp",mdl.tot.desp,"k-desp")+T("Resultado (receitas − despesas − investimentos)","rec",mdl.tot.res,"k-res");
 return`<div class="seg"><button class="${mes?"on":""}" data-a="rs" data-v="mes">Por mês</button><button class="${mes?"":"on"}" data-a="rs" data-v="ano">Ano inteiro</button></div>`+(mes?monthBar():"")+
 `<div class="card" style="padding:14px"><div class="row sp"><h2 style="margin:0">${mes?`${MF[mon]} de ${Y}`:`Ano de ${Y}`}</h2><label class="row mut" style="font-size:13px"><input type="checkbox" data-c="rsall" ${rsAll?"checked":""} style="width:18px;min-height:18px"> Mostrar itens sem valor</label></div><p class="mut" style="font-size:12.5px;margin:6px 0 10px">Planejado vem da aba Planejamento e realizado, dos Lançamentos. Dica: use o mesmo nome do item no Planejamento para o sistema comparar linha a linha. Cartões entram só no planejado.</p><div class="scroll rs"><table class="rst">${head}${body}</table></div></div>`};

const monthBar=()=>`<div class="months">${M.map((m,i)=>`<button class="s ${i===mon?"on":""}" data-a="mon" data-v="${i}">${m}</button>`).join("")}</div>`;
V.lanc=()=>{const x=calc(mon),es=[...entries()].sort((a,b)=>(b.day||0)-(a.day||0)),map=Object.fromEntries(items().map(i=>[i.id,i]));
 const days=new Date(Y,mon+1,0).getDate();let last=null;
 const list=es.length?es.map(e=>{const i=map[e.item],t=i?.cat.type,h=e.day!==last?`<div class="dia">${e.day} de ${MF[mon].toLowerCase()}</div>`:"";last=e.day;return h+`<button class="mov" data-a="entry" data-id="${e.id}"><span><b>${esc(i?.name)}</b><small>${esc(i?.cat.name)}${e.note?" · "+esc(e.note):""}</small></span><em class="${t==="rec"?"ok":t==="desp"?"bad":""}">${t==="rec"?"+ ":t==="desp"?"− ":""}${brl(e.val)}</em></button>`}).join(""):`<p class="mut">Nada lançado em ${MF[mon]}. Toque em “Novo lançamento”.</p>`;
 const grid=`<p class="mut">Toque no + para lançar naquele item.</p><div class="scroll"><table><tr><th>Item</th>${Array.from({length:days},(_,d)=>`<th>${d+1}</th>`).join("")}<th>Total</th></tr>${cfg().cats.map(c=>`<tr class="t"><td>${esc(c.name)}</td>${"<td></td>".repeat(days)}<td>${brl(x.cats[c.id]||0)}</td></tr>`+c.items.map(i=>`<tr><td><button class="s" data-a="entry" data-item="${i.id}" aria-label="Lançar">+</button> ${esc(i.name)}</td>${Array.from({length:days},(_,d)=>{const v=sum(es.filter(e=>e.item===i.id&&e.day===d+1).map(e=>e.val));return`<td>${v?fmtN(v):""}</td>`}).join("")}<td>${brl(x.by[i.id]||0)}</td></tr>`).join("")).join("")}</table></div>`;
 return monthBar()+hero(`Saldo de ${MF[mon]}`,x.res,x)+`<div class="card"><h2>Movimentações</h2>${list}</div>`+fold("Gráficos do mês",donut(catData(x),"Despesas do mês por categoria"))+fold("Como estou na minha regra",method(x))+fold("Ver por dia do mês",grid)};

function planTable(k,title){const p=plan(),R=p[k];
 return`<tr class="t"><td>${title}</td><td></td>${M.map(()=>"<td></td>").join("")}<td></td><td></td></tr>`+R.map(r=>`<tr><td><input class="n" list="dl-items" value="${esc(r.name)}" data-c="pname" data-k="${k}" data-id="${r.id}" aria-label="Nome"></td><td><input class="d" inputmode="numeric" value="${r.day}" data-c="pday" data-k="${k}" data-id="${r.id}" aria-label="Dia"></td>${r.v.map((v,m)=>`<td><input inputmode="decimal" value="${fmtN(v)}" data-c="pval" data-k="${k}" data-id="${r.id}" data-m="${m}" aria-label="${M[m]}"></td>`).join("")}<td>${brl(sum(r.v))}</td><td><button class="s" data-a="prep" data-k="${k}" data-id="${r.id}">Repetir</button> <button class="s" data-a="pdel" data-k="${k}" data-id="${r.id}">Excluir</button></td></tr>`).join("")+`<tr><td><button class="s p" data-a="padd" data-k="${k}">+ Adicionar linha</button></td>${"<td></td>".repeat(15)}</tr>`}
V.plan=()=>{if(pv==="mes")return planMonth();const T=M.map((_,m)=>planTot(m)),tot=k=>sum(T.map(t=>t[k])),neg=T.map((t,i)=>t.saldo<-.005?M[i]:null).filter(Boolean);
 const line=(n,k,cls)=>`<tr class="t"><td>${n}</td><td></td>${T.map(t=>`<td class="${cls&&t[k]<0?"bad":""}">${brl(t[k])}</td>`).join("")}<td>${brl(tot(k))}</td><td></td></tr>`;
 return planSwitch()+kpis([["Recebimentos no ano",brl(tot("rec"))],["Pagamentos no ano",brl(tot("pag"))],[`Renda destinada (${cfg().rule.o}%)`,brl(tot("dest"))],["Previsão de saldo",brl(tot("saldo")),tot("saldo")<0?"bad":"ok"],["Sobra sobre a renda total",brl(tot("livre")),tot("livre")<0?"bad":"ok"]])+
 (neg.length?`<div class="card bad"><b>Atenção! Ajuste necessário</b> em: ${neg.join(", ")}</div>`:"")+
 `<div class="card"><div class="row sp"><h2>Planejamento anual ${Y}</h2><button class="s" data-a="pcopy">Copiar do ano anterior</button></div><p class="mut">Edite direto nas células. “Repetir” copia o primeiro valor preenchido para os meses seguintes.</p><div class="scroll" id="pt"><table><tr><th>Descrição</th><th>Dia</th>${M.map(m=>`<th>${m}</th>`).join("")}<th>Total</th><th></th></tr>${planTable("rec","Recebimento")}${line("Total recebido","rec")}${planTable("pag","Pagamento")}<tr class="t"><td>Cartões de crédito</td>${"<td></td>".repeat(15)}</tr>${cfg().cards.map(c=>`<tr><td>${esc(c.name)}</td><td>${c.venc||""}</td>${M.map((_,m)=>`<td>${brl(cardAt(c,Y,m))}</td>`).join("")}<td>${brl(sum(M.map((_,m)=>cardAt(c,Y,m))))}</td><td><button class="s" data-a="tab" data-v="cart">Ver</button></td></tr>`).join("")}${line("Total de pagamentos","pag")}${line(`Renda destinada (${cfg().rule.o}%)`,"dest")}${line("Previsão de saldo","saldo",true)}</table></div></div>
<div class="card"><h2>Renda destinada x pagamentos</h2>${cols([["Renda destinada",T.map(t=>t.dest),0],["Pagamentos fixos",T.map(t=>t.fix),2],["Cartões",T.map(t=>t.card),1]],"Renda destinada comparada aos pagamentos")}</div>`};

let pv="mes";
const planSwitch=()=>`<div class="seg"><button class="${pv==="mes"?"on":""}" data-a="pv" data-v="mes">Por mês</button><button class="${pv==="ano"?"on":""}" data-a="pv" data-v="ano">Ano inteiro</button></div>`;
function planMonth(){const p=plan(),t=planTot(mon),R=cfg().rule;
 const list=(k,title,btn)=>`<div class="card"><div class="row sp"><h2>${title}</h2><b>${brl(k==="rec"?t.rec:t.fix)}</b></div>${p[k].map(r=>`<div class="prow"><input class="nm" list="dl-items" value="${esc(r.name)}" data-c="pname" data-k="${k}" data-id="${r.id}" aria-label="Nome"><label>Dia<input class="d" inputmode="numeric" value="${r.day}" data-c="pday" data-k="${k}" data-id="${r.id}"></label><label>Valor em ${M[mon]}<input class="vl" inputmode="decimal" placeholder="0,00" value="${fmtN(r.v[mon])}" data-c="pval" data-k="${k}" data-id="${r.id}" data-m="${mon}"></label><div class="row">${r.v[mon]?`<button class="s ghost" data-a="pzero" data-k="${k}" data-id="${r.id}">Sem valor em ${M[mon]}</button>`:""}${mon<11?`<button class="s" data-a="prep1" data-k="${k}" data-id="${r.id}">Repetir até Dez</button>`:""}<button class="s ghost" data-a="pdel" data-k="${k}" data-id="${r.id}">Excluir</button></div></div>`).join("")}<button class="add" data-a="padd" data-k="${k}">${btn}</button></div>`;
 return planSwitch()+monthBar()+`<div class="hero"><small>Previsão de saldo em ${MF[mon]}</small><strong>${brl(t.saldo)}</strong><div class="row"><span>Renda destinada (${R.o}%) ${brl(t.dest)}</span><span>Pagamentos ${brl(t.pag)}</span></div></div>`+(t.rec||t.pag?`<div class="tip ${t.saldo<-.005?"bad":"ok"}">${t.saldo<-.005?`Atenção! Ajuste necessário: os pagamentos passam ${brl(-t.saldo)} dos ${R.o}% da regra.`:`Pagamentos dentro dos ${R.o}% da regra ${rname(R)}.`}</div>`:"")+list("rec","Recebimentos","+ Adicionar recebimento")+list("pag","Pagamentos","+ Adicionar pagamento")+`<div class="card"><div class="row sp"><h2>Cartões de crédito</h2><b>${brl(t.card)}</b></div>${cfg().cards.map(c=>`<div class="row sp line"><span>${esc(c.name)}</span><span>${brl(cardAt(c,Y,mon))}</span></div>`).join("")}<button class="add" data-a="tab" data-v="cart">Gerenciar cartões</button></div>`}

V.cart=()=>{const C=cfg().cards,T=M.map((_,m)=>sum(C.map(c=>cardAt(c,Y,m)))),N=M.map((_,m)=>sum(C.map(c=>cardAt(c,Y+1,m))));
 const yearTable=c=>`<details><summary>Ver o ano inteiro</summary><div class="scroll"><table><tr><th>Compra</th>${M.map(m=>`<th>${m}</th>`).join("")}<th>Total</th></tr>${c.buys.map(b=>{const v=M.map((_,m)=>buyAt(b,Y,m));return`<tr><td>${esc(b.desc)}</td>${v.map(x=>`<td>${x?brl(x):""}</td>`).join("")}<td>${brl(sum(v))}</td></tr>`}).join("")}<tr class="t"><td>Fatura</td>${M.map((_,m)=>`<td>${brl(cardAt(c,Y,m))}</td>`).join("")}<td>${brl(sum(M.map((_,m)=>cardAt(c,Y,m))))}</td></tr></table></div></details>`;
 const buyRow=(c,b)=>{const k=Y*12+mon-ym(b.start)+1,[a,mm]=b.start.split("-"),act0=k>=1&&(b.n===0||k<=b.n),pul=(b.skip||[]).includes(skipKey(Y,mon)),act=act0&&!pul;return`<div class="line"><div class="row sp"><b>${esc(b.desc)}</b><span>${act?brl(b.value):pul?"Não cobrado":"–"}</span></div><div class="row sp"><span class="mut">${pul?`Pulada em ${M[mon]} (não cobrada)`:act?b.n===0?"Recorrente · todo mês":`Parcela ${k} de ${b.n}`:b.n===0?`Recorrente a partir de ${M[mm-1]}/${a}`:`${b.n}x desde ${M[mm-1]}/${a}`}</span><span class="row">${act0?`<button class="s ghost" data-a="bskip" data-card="${c.id}" data-id="${b.id}">${pul?"Voltar "+M[mon]:"Não cobrado em "+M[mon]}</button>`:""}<button class="s" data-a="buy" data-card="${c.id}" data-id="${b.id}">Editar</button></span></div>${b.n===0?"":bar(k/b.n,"var(--pri)")}</div>`};
 return monthBar()+kpis([[`Faturas de ${MF[mon]}`,brl(T[mon])],[`Total em ${Y}`,brl(sum(T))],[`Comprometido em ${Y+1}`,brl(sum(N))]])+
 C.map((c,n)=>`<div class="card"><div class="plastic p${n%4}"><div class="row sp"><b>${esc(c.name)}</b><span>${c.venc?`Vence dia ${c.venc}`:""}</span></div><small>Fatura de ${MF[mon]}</small><strong>${brl(cardAt(c,Y,mon))}</strong></div>${c.buys.map(b=>buyRow(c,b)).join("")||`<p class="mut">Nenhuma compra neste cartão.</p>`}<div class="row sp" style="margin:6px 0"><button class="s p" data-a="buy" data-card="${c.id}">+ Compra</button><button class="s" data-a="card" data-id="${c.id}">Editar cartão</button></div>${c.buys.length?yearTable(c):""}</div>`).join("")+`<button class="add" style="margin:0 0 14px" data-a="card">+ Adicionar cartão</button>`+
 (C.length?`<div class="grid"><div class="card"><h2>Faturas por mês</h2>${cols([[String(Y),T,1],[String(Y+1),N,2]],"Faturas por mês")}</div><div class="card"><h2>Peso de cada cartão em ${Y}</h2>${donut(C.map((c,i)=>[c.name,sum(M.map((_,m)=>cardAt(c,Y,m))),i]),"Total por cartão")}</div></div>`:"")};

const GN={o:"Obrigatórias",v:"Dia a dia",i:"Reserva e investimentos"};
function normFollow(){const E=cfg().env,R=cfg().rule;["o","v","i"].forEach(g=>{const L=E.list.filter(e=>e.g===g),t=sum(L.map(e=>e.pct));if(t>0)L.forEach(e=>e.pct=Math.round(R[g]*e.pct/t*100)/100)});E.abs=true}
function envPct(){const E=cfg().env;if(!E.abs){if(E.follow)normFollow();E.abs=true;save()}return E.list.map(e=>e.pct)}
V.metas=()=>{const E=cfg().env,x=year(),avg=x.n?x.rec/x.n:0,inc=E.income||avg,P=envPct(),t=sum(P),R=cfg().rule;
 const orphan=E.follow?["o","v","i"].filter(g=>R[g]>0&&!E.list.some(e=>e.g===g)):[];
 const pg=g=>sum(P.filter((_,i)=>E.list[i].g===g));
 const warn=[];if(pg("i")<R.i-.05)warn.push(`Prioridade financeira abaixo dos ${R.i}% da sua regra.`);if(pg("o")>R.o+.05)warn.push(`Despesas obrigatórias acima dos ${R.o}% da sua regra.`);if(pg("v")>R.v+.05)warn.push(`Dia a dia acima dos ${R.v}% da sua regra.`);
 if(Math.abs(t-100)>.05)warn.unshift(`Os envelopes somam ${pc(t/100)}. O ideal é fechar 100%.`);
 if(orphan.length)warn.unshift("Há uma parte da regra sem envelope. Crie um envelope para ela.");
 return`<div class="card"><h2>Metas de gastos (envelopes)</h2><div class="row"><label>Renda mensal <input id="inc" inputmode="decimal" data-c="inc" value="${fmtN(E.income)}" placeholder="${fmtN(Math.round(avg*100)/100)||"0,00"}"></label><label class="row"><input type="checkbox" data-c="follow" ${E.follow?"checked":""}> Seguir a regra ${R.o}/${R.v}/${R.i}</label></div><p class="mut">${E.income?"":"Sem valor informado, usa a média das receitas lançadas. "}${E.follow?"Cada grupo tem o limite da sua regra. Ao chegar nele, é preciso reajustar alguma meta.":"A soma dos envelopes não pode passar de 100% da renda."}</p>${E.follow?["o","v","i"].filter(g=>R[g]>0).map(g=>{const u=pg(g),full=u>=R[g]-.05;return`<div style="margin:10px 0 4px"><div class="row sp"><b>${GN[g]}: ${pc(u/100)} de ${R[g]}%</b><span class="${full?"ok":"mut"}">${full?"Fechado ✓":`Restam ${pc(Math.max(0,R[g]-u)/100)}`}</span></div>${bar(R[g]?Math.min(1,u/R[g]):0,u>R[g]+.05?"var(--bad)":"var(--pri)")}</div>`}).join("")+(["o","v","i"].every(g=>!R[g]||pg(g)>=R[g]-.05)?`<p class="warn"><b>Todos os grupos da regra estão fechados.</b> Para incluir ou aumentar um envelope, reajuste (diminua) alguma meta.</p>`:""):`<div style="margin:10px 0 4px"><div class="row sp"><b>Distribuído: ${pc(t/100)} de 100%</b><span class="${t>=99.95?"ok":"mut"}">${t>=99.95?"Metas fechadas ✓":`Restam ${pc(Math.max(0,100-t)/100)}`}</span></div>${bar(Math.min(1,t/100),t>100.05?"var(--bad)":"var(--pri)")}</div>`+(t>=99.95?`<p class="warn"><b>Suas metas chegaram a 100% da renda.</b> Para incluir ou aumentar um envelope, reajuste (diminua) alguma meta.</p>`:"")}${warn.map(w=>`<p class="warn">${w}</p>`).join("")}</div>
<div class="grid">${E.list.map((e,i)=>`<div class="card"><div class="row sp"><h3>${i+1}º ${esc(e.name)}</h3><button class="s" data-a="env" data-id="${e.id}">Editar</button></div><div class="row sp"><b style="font-size:20px">${brl(inc*P[i]/100)}</b><span class="mut">${pc(P[i]/100)}</span></div>${e.weekly?`<div class="mut">Semanal: ${brl(inc*P[i]/400)}</div>`:""}</div>`).join("")}</div>
<div class="row" style="margin-bottom:12px"><button class="p" data-a="env">+ Novo envelope</button></div>
<div class="card"><h2>Distribuição da renda</h2>${donut(E.list.map((e,i)=>[e.name,inc*P[i]/100,i]),"Distribuição por envelope")}</div>`};

V.diag=()=>{const mx=dg==="mes",x=mx?(c=>({...c,n:c.rec>0?1:0}))(calc(mon)):year(),n=x.n||1,inc=x.rec/n,R=cfg().rule,C=cfg().cats.filter(c=>c.type==="desp"),ob=x.o/n,com=inc?ob/inc:0;
 const need=R.o?ob/(R.o/100):0,adj=ob-inc*R.o/100,sq=Math.round(com*100);
 const top=`<div class="seg"><button class="${mx?"on":""}" data-a="dg" data-v="mes">Por mês</button><button class="${mx?"":"on"}" data-a="dg" data-v="ano">Ano inteiro</button></div>`+(mx?monthBar():"");
 if(!x.n)return top+`<div class="card"><h2>Diagnóstico financeiro</h2><p class="mut">Lance ao menos uma receita ${mx?`em ${MF[mon]} de ${Y}`:`em ${Y}`} para gerar o diagnóstico.</p></div>`;
 return top+kpis([[mx?"Renda do mês":"Média de renda mensal",brl(inc)],[mx?"Obrigatórias do mês":"Obrigatórias (média mensal)",brl(ob)],["Comprometimento com obrigatórias",pc(com),com>R.o/100?"bad":"ok"],[`Renda necessária para ${R.o}%`,R.o?brl(need):"–"],["Ajuste necessário",adj>0?brl(adj):"Nenhum",adj>0?"bad":"ok"]])+
 `<div class="grid"><div class="card"><h2>Despesas obrigatórias por categoria</h2>${C.map((c,i)=>{const v=(x.co[c.id]||0)/n;return`<div class="row sp"><span>${esc(c.name)}</span><span class="mut">${brl(v)} · ${pc(inc?v/inc:0)}</span></div>${bar(inc?v/inc:0,col_(i))}`}).join("")}</div>
<div class="card"><h2>Padrão de vida atual</h2><div class="waffle" role="img" aria-label="${sq}% da renda comprometida">${Array.from({length:100},(_,i)=>`<i style="${i<sq?`background:var(--${i<R.o?"pri":"bad"})`:""}"></i>`).join("")}</div><p class="mut">Cada quadrado é 1% da renda. Vermelho é o que passa do limite de ${R.o}%.</p></div>
<div class="card"><h2>Padrão ideal (${R.o}/${R.v}/${R.i})</h2><table><tr><th>Grupo</th><th>Ideal</th><th>Atual</th></tr>${[["Obrigatórias",R.o,ob],["Variáveis",R.v,x.v/n],["Investimentos",R.i,x.inv/n]].map(a=>`<tr><td>${a[0]}</td><td>${brl(inc*a[1]/100)}</td><td>${brl(a[2])}</td></tr>`).join("")}</table></div>${method(x)}</div>
<div class="card"><h2>Média mensal por categoria (obrigatórias)</h2>${donut(C.map((c,i)=>[c.name,(x.co[c.id]||0)/n,i]),"Obrigatórias por categoria")}</div>`};

const TYPES={rec:"Receita",inv:"Investimento",desp:"Despesa"};
V.ajustes=()=>{
 return ruleHero()+`<div class="card"><div class="row sp"><h2 style="margin:0">Categorias e itens</h2><button class="p" data-a="cat">+ Nova categoria</button></div><p class="mut">Toque em Obrigatória/Variável para trocar.</p></div>
<div class="grid">${cfg().cats.map(c=>`<div class="card"><div class="row sp"><h3>${esc(c.name)} <span class="mut">${TYPES[c.type]}</span></h3><button class="s" data-a="cat" data-id="${c.id}">Editar</button></div><table style="table-layout:fixed">${c.items.map(i=>`<tr><td style="white-space:normal">${esc(i.name)}${i.venc?`<div class="mut">vence dia ${i.venc}</div>`:""}</td><td style="width:105px">${c.type==="desp"?`<button class="s ${i.custo==="O"?"on":""}" data-a="custo" data-id="${i.id}">${i.custo==="O"?"Obrigatória":"Variável"}</button>`:""}</td><td style="width:75px"><button class="s" data-a="item" data-cat="${c.id}" data-id="${i.id}">Editar</button></td></tr>`).join("")}</table><button class="s" data-a="item" data-cat="${c.id}" style="margin-top:8px">+ Novo item</button></div>`).join("")}</div>
<div class="card"><h2>Sua conta</h2><p class="mut" id="conta">${NOME?esc(NOME)+" · ":""}${esc($("#quem").textContent)}</p><div class="row" style="margin-bottom:8px"><button class="s" data-a="nome">${NOME?"Editar nome":"Informar meu nome"}</button></div><div class="row"><button class="p" data-a="install">Instalar como aplicativo</button><button data-a="logout">Sair</button></div></div><div class="card"><h2>Seus dados</h2><div class="row"><button class="p" data-a="export">Baixar cópia de segurança</button><button data-a="import">Importar dados</button><button data-a="reset">Apagar tudo</button></div></div>`};

const TABS=[["painel","Dashboard"],["lanc","Lançamentos"],["plan","Planejamento"],["resumo","Resumo"],["cart","Cartões"],["metas","Metas"],["diag","Diagnóstico"],["ajustes","Ajustes"],["mais","Mais"]];
V.mais=()=>[["metas","Metas de gastos","Quanto separar para cada coisa"],["diag","Diagnóstico","Como está o comprometimento da renda"],["ajustes","Ajustes","Regra, categorias e sua conta"]].map(a=>`<button class="menu" data-a="tab" data-v="${a[0]}"><b>${a[1]}</b><small>${a[2]}</small></button>`).join("");
const IC={resumo:"M4 5h16v14H4zM4 10h16M10 5v14",painel:"M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",lanc:"M12 5v14M5 12h14",plan:"M5 6h14v14H5zM5 10h14M9 3v5M15 3v5",cart:"M3 6h18v12H3zM3 10h18",metas:"M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l8-8",diag:"M4 20V11M10 20V4M16 20v-6M3 20h18",mais:"M5 12h.01M12 12h.01M19 12h.01",ajustes:"M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4"};
let ultimaTela="";
function render(){
 const ys=new Set([Y,Y-1,Y+1,now.getFullYear()]);Object.keys(D).forEach(k=>{const m=k.match(/^[pm]-(\d{4})/);if(m)ys.add(+m[1])});
 for(let y=2026;y<=2030;y++)ys.add(y);
 $("#year").innerHTML=[...ys].sort().map(y=>`<option ${y===Y?"selected":""}>${y}</option>`).join("");
 const grupo=tab;
 $("#nav").innerHTML=TABS.filter(t=>t[0]!=="mais").map(t=>`<button class="${t[0]===grupo?"on":""}" data-a="tab" data-v="${t[0]}" ${t[0]===grupo?'aria-current="page"':""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[t[0]]}"/></svg><span>${t[0]==="lanc"?"Lançar":t[1]}</span></button>`).join("");
 $("#nav").insertAdjacentHTML("afterbegin",`<div class="navhead"><div class="logo">EG</div><div><small>Bem-vinda${first()?",":"!"}</small>${first()?`<b>${esc(first())}</b>`:""}</div></div>`);
 if(!window._mn){window._mn=1;try{if(localStorage.getItem("fin-menu")==="off")document.body.classList.add("menuoff")}catch(e){}}
 { const seen=new Set();$("#dl-items").innerHTML=items().filter(i=>!seen.has(norm(i.name))&&seen.add(norm(i.name))).map(i=>`<option value="${esc(i.name)}">`).join("") }
 $("#title").textContent=TABS.find(t=>t[0]===tab)[1];$("#chip").textContent="Regra "+rname(cfg().rule);
 const sc=[...document.querySelectorAll(".scroll,.months")].map(e=>e.scrollLeft);
 const ab=ultimaTela===tab?[...document.querySelectorAll("#main details")].map(e=>e.open):[];ultimaTela=tab;
 $("#main").innerHTML=V[tab]();
 document.querySelectorAll("#main details").forEach((e,i)=>e.open=!!ab[i]);
 document.querySelectorAll(".scroll,.months").forEach((e,i)=>e.scrollLeft=sc[i]||0);
 const on=$(".months .on");if(on)on.parentNode.scrollLeft=on.offsetLeft-on.parentNode.offsetLeft-120;
}

/* ---------- janelas ---------- */
let onOk=null,onDel=null;
function modal(title,fields,ok,del,okText="Salvar"){
 onOk=ok;onDel=del;
 $("#frm").innerHTML=`<h2>${esc(title)}</h2>`+fields.map(f=>f.html?f.html:`<label>${esc(f.l)}${f.o?`<select name="${f.n}">${f.o.map(o=>o.g?`<optgroup label="${esc(o.g)}">${o.i.map(i=>`<option value="${esc(i[0])}" ${i[0]===f.v?"selected":""}>${esc(i[1])}</option>`).join("")}</optgroup>`:`<option value="${esc(o[0])}" ${o[0]===f.v?"selected":""}>${esc(o[1])}</option>`).join("")}</select>`:`<input name="${f.n}" value="${esc(f.v??"")}" ${f.t?`type="${f.t}"`:""} ${f.im?`inputmode="${f.im}"`:""}>`}</label>`).join("")+`<p class="bad" id="err"></p><div class="row sp"><div>${del?`<button type="button" data-a="mdel">Excluir</button>`:""}</div><div class="row"><button type="button" data-a="mclose">Cancelar</button><button class="p">${okText}</button></div></div>`;
 if(!$("#dlg").open)$("#dlg").showModal();
}
const close=()=>$("#dlg").close();
function ccUpdate(){const F=$("#frm");if(!F.elements.ct)return;const t=F.elements.ct.value,m=F.elements.modo.value;
 F.querySelectorAll("[data-cc]").forEach(e=>e.hidden=e.dataset.cc!==t);
 $("#ct-ajuda").textContent={u:"Uma compra só, que entra apenas na fatura do mês escolhido.",p:"Compra dividida em parcelas, uma em cada fatura.",r:"Assinatura ou cobrança todo mês, sem data para acabar."}[t];
 $("#ct-lv").textContent=t==="r"?"Valor cobrado por mês (R$)":t==="p"?(m==="t"?"Valor total da compra (R$)":"Valor de cada parcela (R$)"):"Valor da compra (R$)";
 const v=num(F.elements.val.value),n=Math.round(num(F.elements.n.value));
 $("#ct-prev").textContent=t==="p"&&v>0&&n>=2?(m==="t"?`Cada parcela: ${brl(Math.round(v/n*100)/100)} (${n}x)`:`Total da compra: ${brl(Math.round(v*n*100)/100)} (${n}x de ${brl(v)})`):"";}
$("#frm").addEventListener("input",ccUpdate);$("#frm").addEventListener("change",ccUpdate);
const confirmBox=(msg,fn)=>modal("Confirmar",[{html:`<p>${esc(msg)}</p>`}],()=>{fn()},null,"Confirmar");
$("#frm").addEventListener("submit",e=>{e.preventDefault();const cur=onOk;const r=cur(Object.fromEntries(new FormData(e.target)));if(typeof r==="string"){$("#err").textContent=r;return}if(onOk===cur)close();render()});

const TIPOS=[["desp","Saída"],["rec","Entrada"],["inv","Guardar"]];
const ultimo={};
function opcoes(tipo,sel){const cs=cfg().cats.filter(c=>c.type===tipo&&c.items.length);return(cs.length?`<option value="">Escolha…</option>`:`<option value="">Cadastre um item em Ajustes</option>`)+cs.map(c=>`<optgroup label="${esc(c.name)}">${c.items.map(i=>`<option value="${i.id}" ${i.id===sel?"selected":""}>${esc(i.name)}</option>`).join("")}</optgroup>`).join("")}
function abrirLanc(d,pre={}){
 const key=mkey(Y,mon),e=entries().find(x=>x.id===d.id),it=items().find(i=>i.id===(e?.item||d.item));
 const tipo=it?.cat.type||pre.tipo||"desp",p2=n=>String(n).padStart(2,"0");
 const hoje=now.getFullYear()===Y&&now.getMonth()===mon?now.getDate():1;
 const data=e?`${Y}-${p2(mon+1)}-${p2(e.day||1)}`:pre.data||`${Y}-${p2(mon+1)}-${p2(hoje)}`;
 modal(e?"Editar lançamento":"Novo lançamento",[{html:`<div class="tipos" role="radiogroup" aria-label="Tipo">${TIPOS.map(t=>`<label class="t-${t[0]}"><input type="radio" name="tipo" value="${t[0]}" ${t[0]===tipo?"checked":""}><span>${t[1]}</span></label>`).join("")}</div><label>Quanto?<input name="val" class="valor" inputmode="decimal" placeholder="0,00" value="${e?fmtN(e.val):""}"></label><label>Com o quê?<select name="item">${opcoes(tipo,it?.id||ultimo[tipo])}</select></label><label>Quando?<input type="date" name="data" value="${data}"></label><label>Observação (opcional)<input name="note" value="${esc(e?.note)}"></label>${e?"":`<label class="check"><input type="checkbox" name="outro" ${pre.outro?"checked":""}> Lançar outro em seguida</label>`}`}],
 f=>{const v=num(f.val),m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(f.data||"");if(v<=0)return"Informe o valor.";if(!f.item)return"Escolha com o que foi.";if(!m||+m[1]<2000||+m[1]>2100)return"Informe a data.";
  const y=+m[1],mm=+m[2]-1,nk=mkey(y,mm),o={id:e?.id||uid(),item:f.item,val:v,day:+m[3],note:f.note};
  if(e&&nk!==key)D[key].e=D[key].e.filter(x=>x.id!==e.id);
  const t=D[nk]||(D[nk]={e:[]}),i=t.e.findIndex(x=>x.id===o.id);i<0?t.e.push(o):t.e[i]=o;
  ultimo[f.tipo]=f.item;Y=y;mon=mm;e&&nk!==key?save(key,nk):save(nk);
  if(f.outro){abrirLanc({},{tipo:f.tipo,data:f.data,outro:true});$("#err").className="ok";$("#err").textContent=`Salvo: ${brl(v)}`}},
 e&&(()=>confirmBox("Excluir este lançamento?",()=>{D[key].e=D[key].e.filter(x=>x.id!==e.id);save(key)})));
}
document.addEventListener("change",ev=>{if(ev.target.name==="tipo"){const s=$("#frm [name=item]");s.innerHTML=opcoes(ev.target.value,ultimo[ev.target.value])}});

const A={
 tab:d=>{tab=d.v;render();scrollTo(0,0)},mon:d=>{mon=+d.v;render()},view:d=>{view=d.v;render()},
 mclose:close,mdel:()=>onDel(),
 entry:d=>abrirLanc(d),
 pzero:d=>{const r=plan()[d.k].find(x=>x.id===d.id);r.v[mon]=0;save("p-"+Y);render()},
 padd:d=>{plan()[d.k].push(row(d.k==="rec"?"Nova renda":"Nova despesa"));save("p-"+Y);render()},
 pdel:d=>{const r=plan()[d.k].find(x=>x.id===d.id);confirmBox(`Excluir a linha “${r.name}” de ${Y}?`,()=>{plan()[d.k]=plan()[d.k].filter(x=>x!==r);save("p-"+Y)})},
 prep:d=>{const r=plan()[d.k].find(x=>x.id===d.id),i=r.v.findIndex(v=>v);if(i<0)return confirmBox("Preencha o valor de um mês antes de repetir.",()=>{});confirmBox(`Copiar ${brl(r.v[i])} de ${M[i]} até Dez? Os valores desses meses serão substituídos.`,()=>{r.v=r.v.map((v,m)=>m>i?r.v[i]:v);save("p-"+Y)})},
 pcopy:()=>{const o=D["p-"+(Y-1)];if(!o)return confirmBox(`Não há planejamento em ${Y-1}.`,()=>{});confirmBox(`Substituir o planejamento de ${Y} pelo de ${Y-1}?`,()=>{D["p-"+Y]=JSON.parse(JSON.stringify(o));save("p-"+Y)})},
 card:d=>{const c=cfg().cards.find(x=>x.id===d.id);modal(c?"Editar cartão":"Novo cartão",[{n:"name",l:"Nome do cartão",v:c?.name},{n:"venc",l:"Dia do vencimento",im:"numeric",v:c?.venc}],f=>{if(!f.name.trim())return"Informe o nome.";if(c){c.name=f.name.trim();c.venc=day(f.venc)}else cfg().cards.push({id:uid(),name:f.name.trim(),venc:day(f.venc),buys:[]});save()},c&&(()=>confirmBox(`Excluir o cartão “${c.name}” e todas as compras dele?`,()=>{cfg().cards=cfg().cards.filter(x=>x!==c);save()})))},
 nome:()=>modal("Seu nome",[{n:"nome",l:"Como você quer ser chamada(o)?",v:NOME}],f=>{const n=f.nome.trim().slice(0,40);if(!n)return"Digite seu nome.";window.cloud.nome(n).catch(()=>{});window.setNome(n)}),
 bskip:d=>{const b=cfg().cards.find(x=>x.id===d.card).buys.find(x=>x.id===d.id),k=skipKey(Y,mon),a=b.skip||[];b.skip=a.includes(k)?a.filter(x=>x!==k):[...a,k];save();render()},
 buy:d=>{const c=cfg().cards.find(x=>x.id===d.card),b=c.buys.find(x=>x.id===d.id);
  const ct=b?(b.n===0?"r":b.n===1?"u":"p"):"u",[ya,ma]=b?b.start.split("-"):[Y,String(mon+1)];
  modal(b?"Editar compra":`Nova compra · ${c.name}`,[{html:`<div class="tipos" role="radiogroup" aria-label="Tipo de compra">${[["u","Compra única"],["p","Parcelada"],["r","Recorrente"]].map(t=>`<label class="t-desp"><input type="radio" name="ct" value="${t[0]}" ${t[0]===ct?"checked":""}><span>${t[1]}</span></label>`).join("")}</div>
<p class="mut" id="ct-ajuda"></p>
<label>Descrição<input name="desc" value="${esc(b?.desc)}"></label>
<div data-cc="p"><label>O que você vai informar?<select name="modo"><option value="t">O valor total da compra</option><option value="p" ${b&&ct==="p"?"selected":""}>O valor de cada parcela</option></select></label></div>
<label><span id="ct-lv">Valor (R$)</span><input name="val" inputmode="decimal" placeholder="0,00" value="${b?fmtN(b.value):""}"></label>
<div data-cc="p"><label>Quantas parcelas?<input name="n" inputmode="numeric" value="${ct==="p"?b.n:""}" placeholder="Ex.: 10"></label><p class="mut" id="ct-prev"></p></div>
<label>Mês da primeira fatura<select name="start">${MF.map((m,k)=>`<option value="${k+1}" ${k+1===+ma?"selected":""}>${m}</option>`).join("")}</select></label>
<label>Ano da primeira fatura<input name="y" inputmode="numeric" value="${ya}"></label>`}],
  f=>{const t=f.ct||"u",y=Math.round(num(f.y));let v=num(f.val),n=1;if(!f.desc.trim())return"Informe a descrição.";if(v<=0)return"Informe o valor.";if(y<2000||y>2100)return"Ano inválido.";
   if(t==="r")n=0;else if(t==="p"){n=Math.round(num(f.n));if(n<2||n>420)return"Informe o número de parcelas (de 2 a 420).";if(f.modo==="t")v=Math.round(v/n*100)/100}
   const o={id:b?.id||uid(),desc:f.desc.trim(),value:v,n,start:`${y}-${String(f.start).padStart(2,"0")}`};b?Object.assign(b,o):c.buys.push(o);save()},
  b&&(()=>{c.buys=c.buys.filter(x=>x!==b);save();close();render()}));ccUpdate()},
 env:d=>{const E=cfg().env,R=cfg().rule,e=E.list.find(x=>x.id===d.id),r2=v=>Math.round(v*100)/100,incM=()=>{const x=year();return E.income||(x.n?x.rec/x.n:0)};
  const used=g=>sum(E.list.filter(q=>q!==e&&(!E.follow||q.g===g)).map(q=>q.pct)),rest=g=>Math.max(0,r2((E.follow?R[g]:100)-used(g)));
  modal(e?"Editar envelope":"Novo envelope",[{n:"name",l:"Nome",v:e?.name},{n:"g",l:"Faz parte de",v:e?.g||"v",o:[["o","Obrigatórias"],["v","Variáveis (dia a dia)"],["i","Investimentos / reserva"]]},{n:"pct",l:"Percentual da renda (%)",im:"decimal",v:e?fmtN(e.pct):""},{html:(()=>{const inc=incM();return`<label>Ou informe em reais (R$)<input name="valor" inputmode="decimal" placeholder="${inc?"":"Informe a renda mensal em Metas"}"></label><p class="mut" style="margin:-4px 0 12px;font-size:12.5px">${E.follow?`Ainda disponível na sua regra: ${["o","v","i"].filter(g=>R[g]>0).map(g=>`${GN[g]} <b>${pc(rest(g)/100)}</b>`).join(" · ")}.`:`Os outros envelopes usam ${pc(used()/100)} da renda. Restam <b>${pc(rest()/100)}</b>${inc?` (${brl(inc*rest()/100)})`:""}.`}</p>`})()},{n:"weekly",l:"Mostrar valor semanal",v:e?.weekly?"1":"0",o:[["0","Não"],["1","Sim"]]}],
  f=>{if(!f.name.trim())return"Informe o nome.";let p=num(f.pct);if(f.valor&&num(f.valor)>0){const inc=incM();if(!inc)return"Para informar em reais, preencha antes a renda mensal.";p=r2(num(f.valor)/inc*100)}if(p<0||p>100)return"Use um número de 0 a 100.";
   const rs=rest(f.g),cap=E.follow?R[f.g]:100;if(p>rs+.001)return rs<=.001?(E.follow?`${GN[f.g]} já fechou os ${cap}% da sua regra. Reajuste (diminua) alguma meta antes.`:"Suas metas já fecharam 100% da renda. Reajuste (diminua) alguma meta antes de incluir esta."):`Passa ${E.follow?`dos ${cap}% de ${GN[f.g]}`:"de 100% da renda"}. Restam só ${fmtN(rs)}%. Reajuste alguma meta antes.`;
   const o={id:e?.id||uid(),name:f.name.trim(),g:f.g,pct:p,weekly:f.weekly==="1"};e?Object.assign(e,o):E.list.push(o);save()},e&&(()=>{E.list=E.list.filter(x=>x!==e);save();close();render()}))},
 pv:d=>{pv=d.v;render()},
 cmp:d=>{cmpMet=d.v;render()},rs:d=>{rsMode=d.v;render()},dg:d=>{dg=d.v;render()},
 menu:()=>{const o=document.body.classList.toggle("menuoff");try{localStorage.setItem("fin-menu",o?"off":"on")}catch(e){}},
 quick:()=>abrirLanc({}),
 prep1:d=>{const r=plan()[d.k].find(x=>x.id===d.id);if(!r.v[mon]||mon===11)return confirmBox(mon===11?"Dezembro é o último mês do ano.":`Preencha o valor de ${M[mon]} antes de repetir.`,()=>{});confirmBox(`Copiar ${brl(r.v[mon])} para os meses depois de ${M[mon]}? Os valores desses meses serão substituídos.`,()=>{r.v=r.v.map((v,m)=>m>mon?r.v[mon]:v);save("p-"+Y)})},
 custo:d=>{for(const c of cfg().cats)for(const i of c.items)if(i.id===d.id)i.custo=i.custo==="O"?"V":"O";save();render()},
 cat:d=>{const c=cfg().cats.find(x=>x.id===d.id);modal(c?"Editar categoria":"Nova categoria",[{n:"name",l:"Nome",v:c?.name},{n:"type",l:"Tipo",v:c?.type||"desp",o:Object.entries(TYPES)}],f=>{if(!f.name.trim())return"Informe o nome.";if(c){c.name=f.name.trim();c.type=f.type}else cfg().cats.push({id:uid(),name:f.name.trim(),type:f.type,items:[]});save()},c&&(()=>{if(c.items.some(i=>used(i.id)))return $("#err").textContent="Há lançamentos nesta categoria. Mova ou exclua os lançamentos antes.";confirmBox(`Excluir a categoria “${c.name}”?`,()=>{cfg().cats=cfg().cats.filter(x=>x!==c);save()})}))},
 item:d=>{const c=cfg().cats.find(x=>x.id===d.cat),i=c.items.find(x=>x.id===d.id);modal(i?"Editar item":`Novo item · ${c.name}`,[{n:"name",l:"Nome",v:i?.name},{n:"cat",l:"Categoria",v:c.id,o:cfg().cats.map(x=>[x.id,x.name])},{n:"custo",l:"Custo (para despesas)",v:i?.custo||"V",o:[["O","Obrigatória"],["V","Variável"]]},{n:"venc",l:"Dia de vencimento ou recebimento",im:"numeric",v:i?.venc}],f=>{if(!f.name.trim())return"Informe o nome.";const o={id:i?.id||uid(),name:f.name.trim(),custo:f.custo,venc:day(f.venc)},to=cfg().cats.find(x=>x.id===f.cat);if(i&&to===c)Object.assign(i,o);else{c.items=c.items.filter(x=>x!==i);to.items.push(o)}save()},i&&(()=>{if(used(i.id))return $("#err").textContent="Há lançamentos neste item. Mova ou exclua os lançamentos antes.";c.items=c.items.filter(x=>x!==i);save();close();render()}))},
 export:()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify({app:LS,data:D})],{type:"application/json"}));a.download="controle-financeiro-backup.json";a.click()},
 retry:()=>{$("#main").innerHTML='<div class="card">Carregando seus dados…</div>';baixar()},
 logout:()=>{const go=async()=>{try{localStorage.removeItem(chave())}catch(e){}await window.cloud.sair()};
  confirmBox(dirty.size||emVoo?"Há dados ainda não enviados para a nuvem. Se sair agora, eles serão perdidos. Sair mesmo assim?":"Sair da sua conta neste aparelho?",()=>{go()})},
 install:async()=>{if(window.pedido){window.pedido.prompt();window.pedido=null}else modal("Instalar no celular",[{html:"<p><b>iPhone:</b> abra o link no Safari, toque em Compartilhar e em “Adicionar à Tela de Início”.</p><p><b>Android:</b> abra no Chrome, toque no menu ⋮ e em “Instalar app” ou “Adicionar à tela inicial”.</p><p><b>Computador:</b> no Chrome ou Edge, use o ícone de instalar na barra de endereço.</p>"}],()=>{},null,"Entendi")},
 import:()=>$("#file").click(),
 reset:()=>confirmBox("Apagar todos os dados e voltar ao modelo em branco? Não é possível desfazer.",()=>replace({cfg:defaults()}))
};
const used=id=>Object.keys(D).some(k=>k[0]==="m"&&D[k]?.e.some(e=>e.item===id));
function replace(n){const old=Object.keys(D);D=n;save(...old,...Object.keys(n))}
function valid(d){const c=d?.cfg;if(!c||!c.rule||!Array.isArray(c.cats)||!Array.isArray(c.cards)||!c.env)return false;return Object.keys(d).every(k=>k==="cfg"||/^p-\d{4}$/.test(k)&&Array.isArray(d[k].rec)&&Array.isArray(d[k].pag)||/^m-\d{4}-\d\d$/.test(k)&&Array.isArray(d[k].e))}
/* valores vindos de arquivo são normalizados antes de entrar na tela */
function clean(d){const c=d.cfg,id=s=>String(s).replace(/[^\w-]/g,"");for(const k in c.rule)c.rule[k]=num(c.rule[k]);
 c.cats.forEach(x=>{x.id=id(x.id);x.type=TYPES[x.type]?x.type:"desp";x.items.forEach(i=>{i.id=id(i.id);i.venc=day(i.venc)})});
 c.cards.forEach(x=>{x.id=id(x.id);x.venc=day(x.venc);x.buys.forEach(b=>{b.skip=Array.isArray(b.skip)?b.skip.filter(k=>/^\d{4}-\d\d$/.test(k)):[];b.id=id(b.id);b.value=num(b.value);b.n=Math.round(num(b.n));b.start=/^\d{4}-\d\d$/.test(b.start)?b.start:"2027-01"})});
 c.env.income=num(c.env.income);c.env.list.forEach(e=>{e.id=id(e.id);e.pct=num(e.pct);e.g=["o","v","i"].includes(e.g)?e.g:"v"});
 for(const k in d){if(k[0]==="p")["rec","pag"].forEach(t=>d[k][t].forEach(r=>{r.id=id(r.id);r.day=day(r.day);r.v=M.map((_,m)=>num(r.v[m]||0))}));if(k[0]==="m")d[k].e.forEach(e=>{e.id=id(e.id);e.item=id(e.item);e.val=num(e.val);e.day=day(e.day)})}
 return d}
$("#file").addEventListener("change",async ev=>{const f=ev.target.files[0];ev.target.value="";if(!f)return;try{const j=JSON.parse(await f.text());if(j.app!==LS||!valid(j.data))throw 0;const n=clean(j.data);confirmBox("Importar este arquivo? Os dados atuais serão substituídos.",()=>{replace(n);tab="painel"})}catch(e){modal("Arquivo inválido",[{html:"<p>Escolha um arquivo de dados deste sistema.</p>"}],()=>{},null,"Ok")}});

document.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(b&&uidAtual)A[b.dataset.a](b.dataset)});
document.addEventListener("change",e=>{const t=e.target,d=t.dataset;
 if(t.id==="year"){Y=+t.value;return render()}
 if(t.dataset.rule!==undefined){if(t.value==="custom"){render();return customRule()}if(t.value!=="atual"){const[o,v,i]=t.value.split(",").map(Number);cfg().rule={o,v,i};if(cfg().env.follow)normFollow();save()}return render()}
 if(!d.c)return;
 if(d.c==="rsall"){rsAll=t.checked;return render()}
 if(d.c==="inc"){cfg().env.income=num(t.value);save()}
 else if(d.c==="follow"){const E=cfg().env;if(!t.checked){const P=envPct();E.list.forEach((x,i)=>x.pct=Math.round(P[i]*100)/100)}E.follow=t.checked;if(t.checked)normFollow();save()}
 else{const r=plan()[d.k].find(x=>x.id===d.id);if(d.c==="pname")r.name=t.value;else if(d.c==="pday")r.day=day(t.value);else r.v[+d.m]=num(t.value);save("p-"+Y)}
 // adia o redesenho para o próximo campo receber o foco
 setTimeout(()=>{const a=document.activeElement,q=a?.dataset?.c?`[data-c="${a.dataset.c}"]`+(a.dataset.id?`[data-id="${a.dataset.id}"]`:"")+(a.dataset.m?`[data-m="${a.dataset.m}"]`:""):null;render();if(q)$(q)?.focus({preventScroll:true})},0);
});
const years=Object.keys(D).map(k=>+(k.match(/^[pm]-(\d{4})/)||[])[1]).filter(Boolean);if(years.length&&!years.includes(Y)){Y=Math.max(...years);mon=0}
addEventListener("online",()=>{flush();sync()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)sync();else if(dirty.size)flush()});
setInterval(()=>{if(dirty.size)flush()},15000);
addEventListener("beforeinstallprompt",e=>{e.preventDefault();window.pedido=e});
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js");
