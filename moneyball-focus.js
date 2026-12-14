"use strict";
const RLMoneyball = (function moneyballFocusModule(){
  "use strict";
  const version="1.0.0-pilot", finite=v=>typeof v==="number"&&Number.isFinite(v);
  const sum=(...vs)=>vs.every(finite)?vs.reduce((a,b)=>a+b,0):null;
  const ratio=(a,b)=>finite(a)&&finite(b)&&b>0?a/b:null;
  const number=v=>{if(finite(v))return v;const s=String(v??"").trim().replace(/,/g,"");return /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)?Number(s):null;};
  function distanceKm(v){const m=String(v??"").trim().replace(/,/g,"").match(/^(\d+(?:\.\d+)?)\s*(km|mi)$/i);return m?Number(m[1])*(m[2].toLowerCase()==="mi"?1.609344:1):null;}
  // Work on a copy; stored exports and source strings are never rewritten.
  function normalizeExport(obj){
    if(!obj||obj._rlCanonical||!Array.isArray(obj.cols)||!Array.isArray(obj.rows))return obj;
    const cols=obj.cols.slice(), texts=new Set(obj.text||[]), alias=cols.indexOf("Tck C"), canonical=cols.indexOf("Tck W");
    if(alias>=0&&canonical<0){cols[alias]="Tck W";texts.delete("Tck C");}
    const numeric=["Fls","Tck W","Distance","Dist/90"];
    for(const k of numeric)if(cols.includes(k))texts.delete(k);
    const indices=numeric.map(k=>[k,cols.indexOf(k)]).filter(x=>x[1]>=0),hasRaw=Array.isArray(obj.rawRows)&&obj.rawRows.length===obj.rows.length;
    const rows=obj.rows.map((r,i)=>{
      const out=r.slice();
      for(const [k,j] of indices){
        if(k==="Distance"||k==="Dist/90"){
          const raw=hasRaw&&Array.isArray(obj.rawRows[i])?obj.rawRows[i][j]:r[j];out[j]=distanceKm(raw);
        }else{out[j]=number(r[j]);if(k==="Tck W"&&out[j]===null&&alias>=0&&canonical>=0)out[j]=number(r[alias]);}
      }
      return out;
    });
    return {...obj,cols,text:[...texts],rows,_rlCanonical:true};
  }
  // A missing component is not zero. Invalid negative non-penalty values are unavailable.
  function strictDerived(s,mins,penaltyXg=0.79){
    const p90=v=>finite(v)&&finite(mins)&&mins>0?v/mins*90:null,d=(a,b)=>finite(a)&&finite(b)?a-b:null,nonneg=v=>finite(v)&&v>=0?v:null;
    const saves=sum(s.Svh,s.Svp,s.Svt),faced=sum(saves,s.Conc);
    s._saves=saves;s._saves_faced=faced;
    s["Save %"]=ratio(saves,faced);s["Catch rate"]=ratio(s.Svh,saves);s["Shots faced/90"]=p90(faced);s["CS/Start"]=ratio(s["Clean Sheets"],s.Starts);s["Pen save %"]=ratio(s["Pens Saved"],s["Pens Faced"]);
    const npxg=nonneg(d(s.xG,finite(s.Pens)?penaltyXg*s.Pens:null)),npg=nonneg(d(s.Gls,s["Pens S"]));
    s._npshots=nonneg(d(s.Shots,s.Pens));s["npxG/90"]=p90(npxg);s["Non-pen G/90"]=p90(npg);s["npG-npxG/90"]=d(s["Non-pen G/90"],s["npxG/90"]);s["npxG/Shot"]=ratio(npxg,s._npshots);
    s["G/SoT"]=ratio(s.Gls,s.ShT);s["Long-shot share"]=ratio(s["Shots Outside Box/90"],s["Shot/90"]);s["Off/90"]=p90(s.Off);s["Pen conv"]=ratio(s["Pens S"],s.Pens);
    s["CCC/90"]=p90(s.CCC);s["npxG+xA/90"]=sum(s["npxG/90"],s["xA/90"]);s["G+A np/90"]=p90(sum(npg,s.Ast));s["A-xA/90"]=p90(d(s.Ast,s.xA));
    s["xA/KP"]=ratio(s.xA,s["K Pas"]);s["OP-KP share"]=ratio(s["OP-KP"],s["K Pas"]);s["Prog/90"]=sum(s["Pr passes/90"],s["Drb/90"]);s["Verticality"]=ratio(s["Pr Passes"],s["Pas A"]);s["FA/90"]=p90(s.FA);
    s["Loss rate"]=ratio(s["Poss Lost/90"],sum(s["Ps A/90"],s["Drb/90"]));
    const lost=finite(s["Poss Lost/90"])&&finite(mins)&&mins>0?s["Poss Lost/90"]*mins/90:null;
    s["Passes per loss"]=ratio(s["Ps C"],lost);s["Tck W/90"]=p90(s["Tck W"]);s["TklW+Int/90"]=p90(sum(s["Tck W"],s.Itc));s["K Tck share"]=ratio(s["K Tck"],s["Tck W"]);s["Fls/Tck"]=ratio(s.Fls,s["Tck A"]);
    s["Errors/90"]=p90(s["Gl Mst"]);s["Cards/90"]=p90(sum(s.Yel,s.Red));s["Fls/90"]=p90(s.Fls);s["Def actions/90"]=p90(sum(s["Tck W"],s.Itc,s.Blk,s.Clear));s["Box def/90"]=p90(sum(s.Blk,s.Clear,s["Shts Blckd"]));
    s["K Hdr share"]=ratio(s["K Hdrs/90"],s["Hdrs W/90"]);s["Press success"]=ratio(s["Pres C"],s["Pres A"]);s["Dist/90 km"]=p90(s.Distance);s["Sprints/km"]=ratio(s["Sprints/90"],s["Dist/90 km"]);s["Pres/km"]=ratio(s["Pres A/90"],s["Dist/90 km"]);
    s["Start rate"]=ratio(s.Starts,s.Apps);s["Mins/App"]=ratio(mins,s.Apps);s["PoM/Start"]=ratio(s.PoM,s.Starts);
    return s;
  }
  const unambiguous=p=>p&&p.key!=null&&!/duplicate|ambiguous/i.test(p.identityType||"");
  const eligible=(p,need)=>p&&p.slots&&need.some(x=>p.slots.has(x));
  function percentile(v,sorted,dir){
    if(!finite(v)||sorted.length<10||sorted[0]===sorted[sorted.length-1])return null;
    let l=0,h=sorted.length;while(l<h){const m=(l+h)>>1;if(sorted[m]<v)l=m+1;else h=m;}
    const below=l;h=sorted.length;while(l<h){const m=(l+h)>>1;if(sorted[m]<=v)l=m+1;else h=m;}
    const p=(below+(l-below)/2)/sorted.length*100;return dir<0?100-p:p;
  }
  function model({players,meta,familyOf,inStrata,minMinutes}){
    const peers=players.filter(p=>unambiguous(p)&&finite(p.mins)&&p.mins>=minMinutes),pools=new Map(),evaluations=new Map(),strata=new Map();
    function observed(p,k){const floor=meta[k]&&meta[k][3];return !p.s||!finite(p.s[k])||(floor&&(!finite(p.s[floor[0]])||p.s[floor[0]]<floor[1]))?null:p.s[k];}
    function pool(st,k){
      const key=st+"|"+k;
      if(!pools.has(key)){if(!strata.has(st))strata.set(st,peers.filter(p=>inStrata(p,st)));pools.set(key,strata.get(st).map(p=>observed(p,k)).filter(finite).sort((a,b)=>a-b));}
      return pools.get(key);
    }
    function score(p,role){
      if(!p||!role||!unambiguous(p))return null;
      const key=role.id+"|"+p.key;if(evaluations.has(key))return evaluations.get(key);
      const grouped=new Map();
      for(const [k,w] of Object.entries(role.w)){if(!finite(w)||w<=0||!meta[k])continue;const f=familyOf(k);if(!grouped.has(f))grouped.set(f,[]);const value=observed(p,k);grouped.get(f).push({k,w,value,pct:percentile(value,pool(role.strata,k),meta[k][1])});}
      let total=0,covered=0,acc=0,core=0,coreSeen=false;const metrics=[],families=[];
      for(const [name,entries] of grouped){
        const cap=Math.max(...entries.map(e=>e.w)),den=entries.reduce((a,e)=>a+e.w,0),has=entries.some(e=>finite(e.pct));
        if(cap>core){core=cap;coreSeen=has;}else if(cap===core&&has)coreSeen=true;
        let seen=0,points=0;total+=cap;
        for(const e of entries){const weight=cap*e.w/den;metrics.push({...e,weight});if(finite(e.pct)){seen+=weight;points+=weight*e.pct;}}
        covered+=seen;acc+=points;families.push({name,weight:cap,coverage:seen/cap,score:seen?points/seen:null});
      }
      const coverage=total?covered/total:0;
      const result={score:total&&coreSeen&&coverage+1e-9>=0.6?acc/covered:null,coverage,lower:total?acc/total:null,upper:total?(acc+(total-covered)*100)/total:null,metrics:metrics.sort((a,b)=>b.weight-a.weight),families};
      evaluations.set(key,result);return result;
    }
    return {score};
  }
  const measured=e=>e&&finite(e.score),reliable=(p,e,min)=>!!p&&measured(e)&&e.coverage+1e-9>=0.8&&p.mins>=min;
  function middle(values){const a=values.filter(finite).sort((a,b)=>a-b),n=a.length;return n<10?null:n%2?a[(n-1)/2]:(a[n/2-1]+a[n/2])/2;}
  // Unique tactical XI, with separate positional cover and existing manual pins.
  function assess({slots,squad,leaguePeers,model,hungarian,minMinutes,pins={}}){
    const clean=squad.filter(unambiguous),byKey=new Map(clean.map(p=>[p.key,p])),fixed=new Map(),used=new Set();
    for(const s of slots){const p=byKey.get(pins[s.code]);if(p&&!used.has(p.key)){fixed.set(s.code,p);used.add(p.key);}}
    const rest=slots.filter(s=>!fixed.has(s.code)),candidates=clean.filter(p=>!used.has(p.key)&&p.mins>=Math.min(450,minMinutes));
    const scored=rest.map(s=>candidates.map(p=>eligible(p,s.need)?model.score(p,s.role):null)),cols=Math.max(candidates.length,rest.length),BIG=1e6;
    const costs=scored.map(row=>Array.from({length:cols},(_,j)=>measured(row[j])?100-row[j].lower:BIG)),asg=costs.length?hungarian(costs):[],assigned=new Map(fixed);
    rest.forEach((s,i)=>{const j=asg[i];if(j>=0&&j<candidates.length&&costs[i][j]<BIG)assigned.set(s.code,candidates[j]);});
    const xiKeys=new Set([...assigned.values()].map(p=>p.key));
    const result=slots.map(s=>{
      const player=assigned.get(s.code)||null,ev=eligible(player,s.need)?model.score(player,s.role):null;
      const peers=leaguePeers.filter(p=>eligible(p,s.need)).map(p=>({p,e:model.score(p,s.role)})).filter(o=>reliable(o.p,o.e,minMinutes)),benchmark=middle(peers.map(o=>o.e.score));
      const depth=clean.filter(p=>eligible(p,s.need)),cover=depth.filter(p=>!xiKeys.has(p.key)),dependable=cover.filter(p=>reliable(p,model.score(p,s.role),minMinutes));
      const gap=reliable(player,ev,minMinutes)&&finite(benchmark)?ev.score-benchmark:null;
      let reason="Monitor",priority=6,mode="monitor";
      if(!player&&!depth.length){reason="No eligible player";priority=0;mode="vacancy";}
      else if(!player||!reliable(player,ev,minMinutes)){reason="Gather evidence on starter";priority=4;mode="evidence";}
      else if(finite(gap)&&gap<=-8){reason="Below league-role median";priority=1;mode="upgrade";}
      else if(!cover.length){reason="No independent positional cover";priority=2;mode="cover";}
      else if(!dependable.length){reason="Cover has limited evidence";priority=3;mode="cover";}
      else if(finite(player.expY)&&player.expY>=0&&player.expY<=1){reason="Contract review near season end";priority=4;mode="succession";}
      return {...s,player,ev,benchmark,peerCount:peers.length,gap,depth,cover,dependable,reason,priority,mode};
    });
    return result.sort((a,b)=>a.priority-b.priority||(a.gap??0)-(b.gap??0)||a.code.localeCompare(b.code));
  }
  function moneyInfo(value){
    const raw=String(value??"").trim();if(!raw||/not for sale|unknown/i.test(raw))return null;
    const hits=[...raw.matchAll(/([£€$])\s*(\d[\d,]*(?:\.\d+)?)\s*([KMB])?/gi)];
    if(!hits.length||new Set(hits.map(x=>x[1])).size!==1||(/[-–—]/.test(raw)&&hits.length<2))return null;
    const values=hits.map(x=>Number(x[2].replace(/,/g,""))*({K:1000,M:1e6,B:1e9}[String(x[3]||"").toUpperCase()]||1));
    return values.every(finite)?{currency:hits[0][1],amount:Math.max(...values),raw}:null;
  }
  function targetList({players,slot,model,minMinutes,currency,feeCap,wageCap}){
    if(!["£","€","$"].includes(currency)||!finite(feeCap)||feeCap<0||!finite(wageCap)||wageCap<0)return [];
    const reference=slot.ev&&measured(slot.ev)?slot.ev:null,choices=[];
    for(const p of players){
      if(!unambiguous(p)||!eligible(p,slot.need)||p.mins<minMinutes)continue;
      const e=model.score(p,slot.role);if(!reliable(p,e,minMinutes))continue;
      const fee=moneyInfo(p.tv),wage=moneyInfo(p.wageTxt);
      if(!fee||!wage||fee.currency!==currency||wage.currency!==currency||!/(?:\/w\b|per week|weekly)/i.test(wage.raw)||fee.amount>feeCap||wage.amount>wageCap)continue;
      if((slot.mode==="upgrade"||slot.mode==="monitor")&&reference&&e.lower<=reference.upper)continue;
      if((slot.mode==="cover"||slot.mode==="succession")&&reference&&e.lower<reference.lower-10)continue;
      if((slot.mode==="vacancy"||slot.mode==="evidence"||!reference)&&finite(slot.benchmark)&&e.lower<slot.benchmark)continue;
      choices.push({p,e,fee,wage,total:fee.amount+wage.amount*52*3});
    }
    const ranked=choices.sort((a,b)=>b.e.lower-a.e.lower||a.total-b.total||String(a.p.key).localeCompare(String(b.p.key)));
    if(!ranked.length)return [];
    const picked=[],keys=new Set();
    function take(o,reason){if(o&&!keys.has(o.p.key)&&picked.length<5){keys.add(o.p.key);picked.push({...o,reason});}}
    take(ranked[0],"Strongest evidenced candidate");
    const competitive=ranked.filter(o=>o.e.lower>=ranked[0].e.lower-10);
    take(competitive.slice().sort((a,b)=>a.total-b.total||b.e.lower-a.e.lower)[0],"Lower estimated ownership cost");
    take(competitive.find(o=>finite(o.p.age)&&o.p.age<=23),"Younger option to scout");
    for(const o of ranked){if(picked.length>=5)break;take(o,"Additional suitable alternative");}
    return picked;
  }
  const stateBySave=new Map();
  function getState(id){
    if(!stateBySave.has(id)){let saved={};try{saved=JSON.parse(localStorage.getItem("rl-moneyball-focus:"+id)||"{}");}catch(_){}
      stateBySave.set(id,{fee:String(saved.fee??""),wage:String(saved.wage??""),currency:saved.currency||"",slot:"",legacy:false,search:false});}
    return stateBySave.get(id);
  }
  function renderHome(h){
    const {root,save,season,esc}=h,state=getState(save.id);
    if(state.legacy){h.legacy();const button=document.createElement("button");button.type="button";button.className="btn primary";button.textContent="Open focused recruitment";button.addEventListener("click",()=>{state.legacy=false;h.refresh();});root.prepend(button);return;}
    const tac=h.tactic,min=Math.max(h.poolMinutes,h.reliableMinutes),m=model({players:season.players,meta:h.meta,familyOf:h.familyOf,inStrata:h.inStrata,minMinutes:h.poolMinutes});
    const slots=h.slots.filter(s=>s.role&&Array.isArray(s.need)),own=season.players.filter(h.isMine),market=season.players.filter(p=>!h.isMine(p));
    const rows=assess({slots,squad:own,leaguePeers:market.filter(p=>p.div===save.myLeague),model:m,hungarian:h.hungarian,minMinutes:min,pins:h.pins});
    if(!rows.length){h.legacy();return;}
    const slot=rows.find(r=>r.code===state.slot)||rows[0];state.slot=slot.code;
    const n=v=>finite(v)?Math.round(v):"—",pct=v=>Math.round(v*100)+"%",label=r=>esc(r.label||r.code),role=r=>esc(r.role.name+" · "+r.role.dutyName),money=v=>esc(state.currency)+Math.round(v).toLocaleString();
    const enabled=state.search&&["£","€","$"].includes(state.currency)&&state.fee.trim()!==""&&state.wage.trim()!==""&&finite(number(state.fee))&&number(state.fee)>=0&&finite(number(state.wage))&&number(state.wage)>=0;
    const targets=enabled?targetList({players:market,slot,model:m,minMinutes:min,currency:state.currency,feeCap:number(state.fee)*1e6,wageCap:number(state.wage)*1000}):[];
    const metricText=e=>e.metrics.filter(x=>finite(x.pct)).slice().sort((a,b)=>b.pct-a.pct).slice(0,3).map(x=>esc(h.statLabel(x.k)+" "+n(x.pct)+"th pct")).join(" · ");
    const targetHtml=targets.map((o,i)=>{
      const weaknesses=o.e.metrics.filter(x=>finite(x.pct)&&x.pct<40).slice(0,2).map(x=>esc(h.statLabel(x.k)+" "+n(x.pct)+"th pct")).join(" · ");
      return '<article class="panel" style="padding:14px;margin-top:10px"><div class="row" style="justify-content:space-between;align-items:flex-start"><div style="min-width:0"><small class="hint">'+esc(o.reason)+'</small><h3 style="margin:3px 0"><button class="linkbtn" type="button" data-focus-player="'+i+'">'+esc(o.p.name)+'</button></h3><span class="hint">'+esc(o.p.club)+' · '+esc(o.p.div)+' · Age '+esc(o.p.age??"unknown")+' · '+n(o.p.mins)+' mins</span></div><b style="font-size:23px">'+n(o.e.score)+'/100</b></div><p class="hint">Evidence '+pct(o.e.coverage)+' · Possible full-evidence range '+n(o.e.lower)+'–'+n(o.e.upper)+' · '+(o.p.div===save.myLeague?"Same competition":"Different competition; check level and context")+'</p><p style="margin:6px 0"><b>Strengths:</b> '+metricText(o.e)+'</p>'+(weaknesses?'<p style="margin:6px 0"><b>Investigate:</b> '+weaknesses+'</p>':'')+'<p style="margin:6px 0"><b>Estimated fee ceiling:</b> '+money(o.fee.amount)+' · <b>Current weekly wage:</b> '+money(o.wage.amount)+'<br><b>Three-year fee + wage estimate:</b> '+money(o.total)+'</p><p class="hint">Not a transfer quote. Scout availability, attributes, injuries, registration and actual demands in FM.</p><div class="row" style="flex-wrap:wrap"><button class="btn sm" type="button" data-focus-player="'+i+'">Detailed player report</button><button class="btn sm primary" type="button" data-focus-shortlist="'+i+'">Add to shortlist</button></div></article>';
    }).join("");
    const req=Object.entries(slot.role.w).sort((a,b)=>b[1]-a[1]).map(([k])=>esc(h.statLabel(k))).join(" · ");
    const note=slot.mode==="upgrade"||slot.mode==="monitor"?"Upgrade candidates must have a higher lower score bound than the starter's upper bound, if measured.":slot.mode==="cover"?"Cover candidates must be close to the starter's evidenced performance.":"These are scouting leads, not confirmed upgrades.";
    root.innerHTML='<section class="panel" style="padding:16px"><div class="row" style="justify-content:space-between;flex-wrap:wrap"><div><h2 style="margin:0">Recruitment focus</h2><p class="hint">'+esc(save.myClub)+' · '+esc(season.label)+' · '+esc(tac.name||tac.formation)+' · Pilot model</p></div><button class="btn sm" type="button" id="focus-legacy">Detailed dashboard</button></div><p>Assess your squad, find up to five evidence-led candidates and scout them in FM24.</p><div class="row" style="flex-wrap:wrap"><button class="btn sm" type="button" data-tab="squad">Squad</button><button class="btn sm" type="button" data-tab="tactic">Tactic</button><button class="btn sm" type="button" data-tab="shortlist">Shortlist</button><a class="btn sm" href="journal.html">Journal</a></div><p class="hint">One observed role score, raw positional percentiles and evidence coverage. No league multiplier, extra aerial bonus or separate philosophy score in this pilot. Existing detailed tools retain their scoring; differences are expected.</p></section><section class="panel" style="padding:16px;margin-top:12px"><h2>Squad priorities</h2><p class="hint">League benchmark = median reliable player in this role/position from your competition (minimum 10 peers). Cover excludes XI players assigned elsewhere; one reserve can cover several slots, not simultaneously.</p><div style="display:grid;gap:7px">'+rows.map(r=>'<button type="button" class="btn" data-focus-slot="'+esc(r.code)+'" style="text-align:left;white-space:normal;display:block;padding:10px" aria-pressed="'+(r.code===slot.code)+'"><b>'+label(r)+'</b> · '+role(r)+'<br>'+esc(r.player?r.player.name:"No measured starter")+' · Score '+n(r.ev?.score)+' · League median '+n(r.benchmark)+' · Cover '+r.cover.length+' ('+r.dependable.length+' evidenced)<br><small>'+esc(r.reason)+'</small></button>').join("")+'</div></section><section class="panel" style="padding:16px;margin-top:12px"><h2>Scout for '+label(slot)+'</h2><p class="hint">'+role(slot)+' · '+esc(slot.reason)+'</p><p><b>Relevant statistics:</b> '+req+'</p><p class="hint">Minimum candidate minutes: '+min+'. Evidence coverage at least 80%. '+note+' The range shows the possible effect of missing inputs, not a probability interval.</p><form id="focus-budget"><div style="display:flex;gap:10px;flex-wrap:wrap"><label class="field">Export currency<select id="focus-currency" required><option value="">Select</option>'+["£","€","$"].map(c=>'<option value="'+c+'"'+(state.currency===c?" selected":"")+'>'+c+'</option>').join("")+'</select></label><label class="field">Max estimated fee (millions)<input id="focus-fee" type="number" min="0" step="any" required value="'+esc(state.fee)+'"></label><label class="field">Max current weekly wage (thousands)<input id="focus-wage" type="number" min="0" step="any" required value="'+esc(state.wage)+'"></label></div><button class="btn primary" type="submit">Find scouting targets</button></form><p class="hint">Caps are saved on this device for this save. Unknown/mixed currency, unknown price or wage and insufficient evidence are excluded from this affordable shortlist. No exchange-rate conversion; $ uses the export symbol only.</p>'+(!enabled?'<p class="hint">Enter your transfer and wage limits to begin.</p>':targets.length?'<p><b>'+targets.length+' scouting target'+(targets.length===1?"":"s")+'</b></p>'+targetHtml:'<p>No candidates meet these evidence, positional and financial requirements. Do not force a signing: review coverage, budget or current role.</p>')+'</section>';
    root.querySelector("#focus-legacy").addEventListener("click",()=>{state.legacy=true;h.refresh();});
    root.querySelectorAll("[data-focus-slot]").forEach(b=>b.addEventListener("click",()=>{state.slot=b.dataset.focusSlot;h.refresh();}));
    root.querySelector("#focus-budget").addEventListener("submit",e=>{
      e.preventDefault();state.currency=root.querySelector("#focus-currency").value;state.fee=root.querySelector("#focus-fee").value;state.wage=root.querySelector("#focus-wage").value;state.search=true;
      try{localStorage.setItem("rl-moneyball-focus:"+save.id,JSON.stringify({currency:state.currency,fee:state.fee,wage:state.wage}));}catch(_){}h.refresh();
    });
    root.querySelectorAll("[data-focus-player]").forEach(b=>b.addEventListener("click",()=>h.openPlayer(targets[Number(b.dataset.focusPlayer)].p.key)));
    root.querySelectorAll("[data-focus-shortlist]").forEach(b=>b.addEventListener("click",async()=>{b.disabled=true;try{await h.addShortlist(targets[Number(b.dataset.focusShortlist)].p);b.textContent="Shortlisted";}catch(err){b.disabled=false;h.notify("Could not save shortlist entry");}}));
  }
  return {version,normalizeExport,strictDerived,percentile,model,assess,moneyInfo,targetList,renderHome,distanceKm};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=RLMoneyball;
else globalThis.RLMoneyball=RLMoneyball;
