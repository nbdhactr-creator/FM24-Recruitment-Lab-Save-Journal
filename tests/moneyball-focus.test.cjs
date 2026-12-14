"use strict";
const api=require("../moneyball-focus.js");
function hungarian(a){
  const n = a.length, m = a[0].length, INF = 1e18;
  const u = new Float64Array(n+1), v = new Float64Array(m+1), p = new Int32Array(m+1), way = new Int32Array(m+1);
  for (let i = 1; i <= n; i++){ p[0] = i; let j0 = 0; const minv = new Float64Array(m+1).fill(INF), used = new Uint8Array(m+1);
    do { used[j0] = 1; const i0 = p[j0]; let delta = INF, j1 = 0;
      for (let j = 1; j <= m; j++) if (!used[j]){ const cur = a[i0-1][j-1] - u[i0] - v[j]; if (cur < minv[j]){ minv[j] = cur; way[j] = j0; } if (minv[j] < delta){ delta = minv[j]; j1 = j; } }
      for (let j = 0; j <= m; j++){ if (used[j]){ u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta; }
      j0 = j1; } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0); }
  const ans = new Array(n).fill(-1); for (let j = 1; j <= m; j++) if (p[j]) ans[p[j]-1] = j-1; return ans;
}
const run=function runMoneyballFocusTests(api){
  const assert=(v,msg)=>{if(!v)throw new Error(msg);},results=[];
  const test=(name,f)=>{f();results.push(name);};
  test("Distance units and unknown distance",()=>{assert(Math.abs(api.distanceKm("106.4mi")-106.4*1.609344)<1e-8,"mile");assert(api.distanceKm("12 km")===12&&api.distanceKm("12")===null,"unknown units");});
  test("Import alias, fouls, units, original input and idempotency",()=>{const x={cols:["Tck C","Fls","Distance","Dist/90"],text:["Tck C","Fls"],rows:[["24","3",106.4,3.6]],rawRows:[["24","3","106.4mi","3.6mi"]]};const y=api.normalizeExport(x);assert(y.cols[0]==="Tck W"&&y.rows[0][0]===24&&y.rows[0][1]===3,"columns");assert(Math.abs(y.rows[0][2]-106.4*1.609344)<1e-8,"distance");assert(x.cols[0]==="Tck C"&&x.rows[0][2]===106.4,"mutation");assert(api.normalizeExport(y)===y,"idempotency");});
  test("Zero is evidence, missing is not; negative non-penalty xG rejected",()=>{const s=api.strictDerived({"Tck W":0,Itc:null,Fls:3,"Tck A":4,xG:0.41,Pens:1,Gls:1,"Pens S":1,Distance:10},90);assert(s["Tck W/90"]===0&&s["TklW+Int/90"]===null,"zero/missing");assert(s["npxG/90"]===null&&s["Non-pen G/90"]===0,"penalties");assert(s["Fls/Tck"]===0.75&&s["Dist/90 km"]===10,"ratios");});
  test("Complete and missing derived-stat prerequisites",()=>{const a=api.strictDerived({Svh:2,Svp:3,Svt:5,Conc:2,"Pr passes/90":4,"Drb/90":1,xG:2,Pens:0,Gls:1,"Pens S":0,Shots:10},180);assert(a["Save %"]===10/12&&a["Prog/90"]===5&&a["npxG/90"]===1,"complete");const b=api.strictDerived({Svh:2,Conc:2,xG:2,Gls:1,"Pr passes/90":4},180);assert(b["Save %"]===null&&b["Prog/90"]===null&&b["npxG/90"]===null,"missing");});
  test("Percentiles reverse negative metrics and reject constant/small pools",()=>{const a=Array.from({length:20},(_,i)=>i);assert(api.percentile(2,a,-1)>api.percentile(15,a,-1),"negative");assert(api.percentile(2,[1,2,3],1)===null&&api.percentile(2,Array(20).fill(2),1)===null,"pool");});
  const role={id:"test",strata:"ST",name:"Test",dutyName:"Attack",w:{a:2,b:1,c:1}};
  const makeP=(key,value,opts={})=>({key,name:key,mins:1500,slots:new Set(["ST-C"]),s:{a:value,b:value,c:value},tv:"£1M - £2M",wageTxt:"£10,000 p/w",age:24,...opts});
  const peers=Array.from({length:20},(_,i)=>makeP("p"+i,i));
  const createModel=ps=>api.model({players:ps,meta:{a:["x",1],b:["x",1],c:["x",1]},familyOf:k=>k==="c"?"c":"ab",inStrata:()=>true,minMinutes:900});
  test("Evidence intervals bound missing information without fabricated scores",()=>{const p=makeP("miss",19,{s:{a:19,b:19,c:null}}),m=createModel([...peers,p]),e=m.score(p,role);assert(e.score!==null&&e.coverage<0.8&&e.upper>e.lower,"coverage");assert(m.score(makeP("none",0,{s:{}}),role).score===null,"no score");});
  test("Budget, currency, wages, minutes, positional eligibility and missing evidence",()=>{const a=makeP("a",19),b=makeP("b",18,{tv:"€1M"}),c=makeP("c",19,{wageTxt:"£50,000 p/w"}),d=makeP("d",19,{mins:100}),e=makeP("e",19,{s:{a:19,b:19}}),f=makeP("f",19,{tv:"Not for sale"}),g=makeP("g",19,{slots:new Set(["D-C"])});const m=createModel([...peers,a,b,c,d,e,f,g]);const out=api.targetList({players:[a,b,c,d,e,f,g],slot:{role,need:["ST-C"],mode:"vacancy",benchmark:60},model:m,minMinutes:1200,currency:"£",feeCap:3e6,wageCap:20000});assert(out.length===1&&out[0].p.key==="a"&&out[0].total===3560000,"filters");assert(api.moneyInfo("£1M - 2M").amount===2e6&&api.moneyInfo("£1M - £2M").amount===2e6,"price range");});
  test("Unique XI, independent cover and missing-data status",()=>{const a=makeP("own1",15),b=makeP("own2",12),c=makeP("own3",11,{mins:100}),m=createModel([...peers,a,b,c]);const rows=api.assess({slots:[{code:"ST1",need:["ST-C"],role},{code:"ST2",need:["ST-C"],role}],squad:[a,b,c],leaguePeers:peers,model:m,hungarian:()=>[0,1],minMinutes:1200});assert(new Set(rows.map(x=>x.player.key)).size===2&&rows.every(x=>x.depth.length===3&&x.cover.length===1&&x.dependable.length===0),"depth");});
  test("No unsupported upgrade from overlapping evidence intervals",()=>{const starter=makeP("starter",18),candidate=makeP("candidate",19,{s:{a:19,b:null,c:19}}),m=createModel([...peers,starter,candidate]);const out=api.targetList({players:[candidate],slot:{role,need:["ST-C"],mode:"upgrade",ev:m.score(starter,role)},model:m,minMinutes:900,currency:"£",feeCap:3e6,wageCap:20000});assert(out.length===0,"overlap");});
  test("No more than five distinct candidates",()=>{const m=createModel(peers);const out=api.targetList({players:peers,slot:{role,need:["ST-C"],mode:"monitor"},model:m,minMinutes:900,currency:"£",feeCap:3e6,wageCap:20000});assert(out.length===5&&new Set(out.map(x=>x.p.key)).size===5,"limit");});

  test("Compact and mixed-unit ranges; refuse mixed currencies",()=>{
    assert(api.moneyInfo("£1–2M").amount===2e6,"compact");
    assert(api.moneyInfo("£500 - £1K").min===500,"mixed unit");
    assert(api.moneyInfo("£500 - £1K").amount===1000,"range max");
    assert(api.moneyInfo("£1M - €2M")===null,"mixed symbols");
    assert(api.moneyInfo("£10,000 p/w").amount===10000,"wage");
  });
  test("Style emphasis preserves metric set and standard weights",()=>{
    const r={id:"dlp",w:{a:2,b:1,c:1}},f=k=>k==="a"?"progression":"other";
    const standard=api.roleProfile(r,"standard",f),pos=api.roleProfile(r,"possession",f);
    assert(JSON.stringify(standard.w)===JSON.stringify(r.w),"standard");
    assert(pos.w.a===2.3&&pos.w.b===1&&Object.keys(pos.w).length===3&&r.w.a===2,"emphasis");
  });
  test("Separate object identity cannot reuse another snapshot score",()=>{
    const m=createModel(peers),a=makeP("same",2),b=makeP("same",19);
    assert(m.score(a,role).score<m.score(b,role).score,"identity cache");
  });
  test("Same-pool comparison and rejection funnel",()=>{
    const m=createModel(peers),args={players:peers,slot:{role,need:["ST-C"],mode:"monitor"},model:m,minMinutes:900,currency:"£",feeCap:3e6,wageCap:20000};
    const f=api.screenCounts(args),a=api.methodComparison({...args,legacyScores:p=>({combined:100-p.s.a,role:p.s.a})});
    assert(f.position===20&&f.affordable===20&&a.count===20,"universe");
    assert(a.combined[0].p.key==="p0"&&a.role[0].p.key==="p19"&&a.focus[0].p.key==="p19","ranking");
  });
  test("Signed-player review requires a later import and stable UID at club",()=>{
    const p=makeP("u",19,{uid:"123",identityType:"fm-uid",club:"Own"}),m=createModel([...peers,p]),e=m.score(p,role);
    const before=api.snapshot(p,e,role,"2026/27","first","reason",200);
    const args={entries:[{name:p.name,status:"signed",focusEvidence:before},{name:"watching",status:"watching",focusEvidence:before}],players:[p],roles:{test:role},model:m,familyOf:k=>k==="c"?"c":"ab",isMine:q=>q.club==="Own",importId:"first"};
    assert(api.outcomes(args).length===1&&api.outcomes(args)[0].status==="Awaiting a later import","later");
    assert(api.outcomes({...args,importId:"later"})[0].now.score===e.score,"observed");
    assert(!api.outcomes({...args,players:[{...p,uid:"different"}],importId:"later"})[0].now,"identity");
  });
  test("One reserve cannot be independently allocated twice",()=>{
    const a=makeP("ownA",15),b=makeP("ownB",15),c=makeP("reserve",15),m=createModel([...peers,a,b,c]);
    const rows=api.assess({slots:[{code:"A",need:["ST-C"],role},{code:"B",need:["ST-C"],role}],squad:[a,b,c],leaguePeers:peers,model:m,hungarian,minMinutes:900,pins:{A:"ownA",B:"ownB"}});
    assert(rows.filter(x=>x.allocated).length===1&&rows.some(x=>x.reason==="Cover shared across positions"),"reserve");
  });
  test("Missing club data is not reported as vacant squad",()=>{
    const root={innerHTML:""};
    api.renderHome({root,save:{id:"empty",myClub:"Club"},season:{players:[]},esc:String,tactic:{},slots:[],isMine:()=>false,meta:{},familyOf:k=>k,inStrata:()=>true,poolMinutes:900,reliableMinutes:1200});
    assert(root.innerHTML.includes("Squad data unavailable"),"empty club");
  });
  return {passed:results.length,results};
};
console.log(JSON.stringify(run(api),null,2));
