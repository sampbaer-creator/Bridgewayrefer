"use client";

import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { motion, MotionConfig } from "motion/react";
import { LayoutDashboard, Inbox, BarChart3, Network, CreditCard, Settings, Menu, Search, ArrowUpRight, Users, CheckCircle, Smartphone, Monitor, RotateCcw, ShieldCheck } from "lucide-react";
import { motionPreset } from "../../../lib/motion";
import { useReducedMotionPreference } from "../../../lib/reduced-motion";
import s from "./glass-lab.module.css";

const modes = ["Original", "V3.2 glass", "Glass material", "V57 composition", "V42 CRM", "Expandable rail", "Mobile dock", "Combined V3.3"] as const;
type Mode = typeof modes[number];
const tabs = [{name:"Overview",Icon:LayoutDashboard},{name:"Referrals",Icon:Inbox},{name:"Analytics",Icon:BarChart3},{name:"Network",Icon:Network},{name:"Billing",Icon:CreditCard},{name:"Settings",Icon:Settings}] as const;
const adminTabs = [{name:"Overview",Icon:LayoutDashboard},{name:"Businesses",Icon:Network},{name:"Activity",Icon:BarChart3},{name:"Billing",Icon:CreditCard},{name:"Settings",Icon:Settings}] as const;
const seed = [{id:1,name:"Alex Morgan",office:"North Dental",status:"New",date:"Dec 7"},{id:2,name:"Jordan Lee",office:"Summit Orthodontics",status:"Contacted",date:"Dec 6"},{id:3,name:"Taylor Chen",office:"Canyon Dental",status:"Completed",date:"Dec 5"},{id:4,name:"Casey Parker",office:"North Dental",status:"New",date:"Dec 4"},{id:5,name:"Morgan Ellis",office:"Summit Orthodontics",status:"Contacted",date:"Dec 3"}];
const defaults={opacity:66,blur:16,radius:22,edge:75,photo:55,refraction:0};
const series=[32,40,35,56,48,63,59,74,65,83,78,92];
const statusOptions=["All","New","Contacted","Completed"];
function Panel({children,className="",operational=false}:{children:ReactNode;className?:string;operational?:boolean}){return <section className={s.panel+" "+className} data-operational={operational||undefined}>{children}</section>}
export default function GlassLab(){
 const [mode,setMode]=useState<Mode>("Combined V3.3");
 const [settings,setSettings]=useState(defaults);
 const [mobile,setMobile]=useState(false);
 const [expanded,setExpanded]=useState(true);
 const [admin,setAdmin]=useState(false);
 const [section,setSection]=useState("Overview");
 const [reduce,setReduce]=useState(false);
 const [solid,setSolid]=useState(false);
 const [search,setSearch]=useState("");
 const [filter,setFilter]=useState("All");
 const [referrals,setReferrals]=useState(seed);
 const [selected,setSelected]=useState<number|null>(null);
 const [replay,setReplay]=useState(0);
 const [metric,setMetric]=useState<"Referrals"|"Completed">("Referrals");
 const [period,setPeriod]=useState("This year");
 const [samplePoint,setSamplePoint]=useState<number|null>(null);
 const [enabled,setEnabled]=useState(true);
 const reduced=useReducedMotionPreference()||reduce;
 const uid=useId();
 const original=mode==="Original";
 const mobileDock=mobile||mode==="Mobile dock";
 const narrow=["Expandable rail","Combined V3.3","V57 composition"].includes(mode)&&!expanded;
 const activeTabs=admin?adminTabs:tabs;
 const panelOpacity=original?100:mode==="V3.2 glass"?68:settings.opacity;
 const style={"--lab-alpha":(solid?100:panelOpacity)+"%","--lab-blur":(original||solid?0:settings.blur)+"px","--lab-radius":settings.radius+"px","--lab-edge":settings.edge+"%","--lab-wash":(100-settings.photo*.72)+"%","--lab-prism":settings.refraction/100} as CSSProperties;
 const visible=referrals.filter(r=>(filter==="All"||r.status===filter)&&[r.name,r.office].join(" ").toLowerCase().includes(search.toLowerCase()));
 const chosen=referrals.find(r=>r.id===selected);
 const completed=referrals.filter(r=>r.status==="Completed").length;
 const values=series.map(n=>Math.round(n*(metric==="Completed"?.63:1)*(period==="This month"?.42:1)));
 const changeSection=(name:string)=>{setSection(name);setSelected(null);setSamplePoint(null);};
 const changeWorkspace=(isAdmin:boolean)=>{setAdmin(isAdmin);setSection("Overview");setSelected(null);setFilter("All");setSearch("");setSamplePoint(null);};
 function addReferral(){setReferrals(old=>[{id:Math.max(...old.map(x=>x.id))+1,name:"Demo referral "+(old.length+1),office:"North Dental",status:"New",date:"Dec 7"},...old]);}
 const slider=(key:keyof typeof defaults,label:string,min:number,max:number,unit="")=><label className={s.range} key={key}><span>{label}<output>{settings[key]}{unit}</output></span><input type="range" min={min} max={max} value={settings[key]} onChange={e=>setSettings(v=>({...v,[key]:Number(e.target.value)}))}/></label>;
 return <MotionConfig reducedMotion={reduced?"always":"never"}><main id="main-content" className={s.lab}>
  <header className={s.labHeader}><div><small>BRIDGEWAY / DESIGN ENGINEERING</small><h1>V3.3 Liquid Glass Lab</h1><p>Local prototype. Synthetic data only. No live actions.</p></div><button onClick={()=>{setSettings(defaults);setReplay(n=>n+1);setSolid(false);setReduce(false);}}><RotateCcw size={16}/> Reset material</button></header>
  <div className={s.variants} aria-label="Design variants">{modes.map(m=><button key={m} aria-pressed={m===mode} onClick={()=>{setMode(m);setExpanded(true);}}>{m}</button>)}</div>
  <div className={s.labLayout}>
   <aside className={s.controls}><h2>Material controls</h2>{slider("opacity","Panel opacity",20,100,"%")}{slider("blur","Frost",0,32,"px")}{slider("radius","Radius",8,36,"px")}{slider("edge","Edge brightness",0,100,"%")}{slider("photo","Photo visibility",0,100,"%")}{slider("refraction","Prismatic edge (CSS proxy)",0,100,"%")}
    <label className={s.toggle}><input type="checkbox" checked={reduce} onChange={e=>setReduce(e.target.checked)}/> Reduced motion</label><label className={s.toggle}><input type="checkbox" checked={solid} onChange={e=>setSolid(e.target.checked)}/> Reduced transparency</label>
    <div className={s.controlButtons}><button aria-pressed={!mobile} onClick={()=>setMobile(false)}><Monitor size={16}/> Desktop</button><button aria-pressed={mobile} onClick={()=>setMobile(true)}><Smartphone size={16}/> Mobile</button><button onClick={()=>setReplay(n=>n+1)}>Replay motion</button></div>
    <h2>Workspace</h2><div className={s.controlButtons}><button aria-pressed={!admin} onClick={()=>changeWorkspace(false)}>Business</button><button aria-pressed={admin} onClick={()=>changeWorkspace(true)}>Platform admin</button></div>
    <p className={s.note}>The eight views are original BridgeWay experiments, not copies of restricted templates. Optical edge uses a CSS proxy. Exact React Bits source can be installed separately.</p>
   </aside>
   <div className={s.previewScroll}><div className={s.workspace} style={style} data-original={original||undefined} data-solid={solid||undefined} data-mobile={mobileDock||undefined} data-narrow={narrow||undefined} data-variant={mode} data-testid="glass-workspace">
    <header className={s.topbar}><img src="/brand-logo.png" alt="BridgeWay" className={s.logo}/><div className={s.workspaceLabel}>{admin?"Platform administration":"North Dental workspace"}</div><button className={s.avatar} aria-label="Switch demo workspace" onClick={()=>changeWorkspace(!admin)}>{admin?"PA":"ND"}</button></header>
    <nav className={s.rail} aria-label={admin?"Platform navigation":"Business navigation"}><button className={s.railToggle} aria-label={expanded?"Collapse navigation":"Expand navigation"} aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}><Menu size={20}/></button>{activeTabs.map(({name,Icon})=><button key={name} aria-current={section===name?"page":undefined} aria-label={name} onClick={()=>changeSection(name)}>{section===name&&<motion.span className={s.indicator} layoutId={reduced?undefined:uid+"-nav"} transition={reduced?motionPreset.instant:motionPreset.snappy}/>}<Icon size={19}/><span>{name}</span></button>)}</nav>
    <motion.div className={s.main} key={(admin?"admin":"business")+section} initial={reduced?false:{y:5}} animate={{y:0}} transition={reduced?motionPreset.instant:motionPreset.reveal}>
     <header className={s.heading}><div><small>{admin?"PLATFORM":"WORKSPACE"} / {section.toUpperCase()}</small><h2>{section==="Overview"?(admin?"Platform overview":"Business overview"):section}</h2><p>{admin?"Synthetic administration preview":"Your referral network at a glance"}</p></div><select aria-label="Reporting period" value={period} onChange={e=>setPeriod(e.target.value)}><option>This year</option><option>This month</option></select></header>
     {(section==="Overview"||section==="Analytics")&&<>
      <div className={s.kpis} key={"kpi"+replay}>{[{label:admin?"Businesses":"Total referrals",value:admin?12:243+referrals.length,Icon:Inbox},{label:admin?"Active locations":"Completed",value:admin?28:168+completed,Icon:CheckCircle},{label:admin?"Active cards":"Referral partners",value:admin?84:32,Icon:Users}].map(({label,value,Icon},i)=><motion.div key={label} initial={reduced?false:{y:7}} animate={{y:0}} transition={reduced?motionPreset.instant:{...motionPreset.reveal,delay:i*.04}}><Panel><div className={s.kpiTop}><span>{label}</span><Icon size={17}/></div><strong className={s.count}>{value}</strong><span className={s.kpiHint}><ArrowUpRight size={14}/> Demo metric</span></Panel></motion.div>)}</div>
      <div className={s.dashboardGrid}><Panel className={s.chart}><div className={s.panelHeading}><div><h3>{admin?"Platform activity":"Referral activity"}</h3><p>Illustrative reporting data</p></div><div className={s.segment}>{(["Referrals","Completed"] as const).map(m=><button key={m} aria-pressed={metric===m} onClick={()=>{setMetric(m);setSamplePoint(null);}}>{m}</button>)}</div></div><div className={s.plot} aria-label="Monthly activity">{values.map((n,i)=><button key={i} aria-label={"Month "+(i+1)+": "+n} onFocus={()=>setSamplePoint(i)} onMouseEnter={()=>setSamplePoint(i)} onClick={()=>setSamplePoint(i)} className={s.barCell}><motion.span key={metric+period+i} initial={reduced?false:{opacity:.75}} animate={{opacity:1}} transition={reduced?motionPreset.instant:motionPreset.data} style={{height:n+"%"}} className={s.bar} data-selected={samplePoint===i||undefined}/><small>{["J","F","M","A","M","J","J","A","S","O","N","D"][i]}</small></button>)}</div><p className={s.chartValue} aria-live="polite">{samplePoint===null?"Select a month to inspect the value":"Month "+(samplePoint+1)+": "+values[samplePoint]+" "+metric.toLowerCase()}</p><details><summary>Chart data</summary><table><tbody>{values.map((v,i)=><tr key={i}><th>Month {i+1}</th><td>{v}</td></tr>)}</tbody></table></details></Panel>
      <Panel><h3>{admin?"Workspace activity":"Recent referrals"}</h3><p>Latest activity</p><ul className={s.activity}>{(admin?seed:referrals).slice(0,3).map(r=><li key={r.id}><button onClick={()=>{if(!admin){setSection("Referrals");setSelected(r.id);}else setSection("Activity");}}><span className={s.person}>{r.name[0]}</span><span><b>{admin?"Demo workspace "+r.id:r.name}</b><small>{admin?"Activity event":r.office}</small></span><em>{r.status}</em></button></li>)}</ul><button className={s.textButton} onClick={()=>changeSection(admin?"Activity":"Referrals")}>View all activity</button></Panel></div>
      <Panel className={s.nfc}><div className={s.nfcCard}><small>BRIDGEWAY</small><strong>NFC</strong><span>Referral network</span></div><div><h3>Connected referral network</h3><p>Manage demo offices, partners and NFC cards.</p><button className={s.textButton} onClick={()=>changeSection(admin?"Businesses":"Network")}>Explore network <ArrowUpRight size={15}/></button></div></Panel>
     </>}
     {section==="Referrals"&&<Panel operational><div className={s.panelHeading}><div><h3>Referral workbench</h3><p>Demo records, never real patient data.</p></div><button onClick={addReferral}>Add demo referral</button></div><div className={s.filters}><label><Search size={16}/><input aria-label="Search referrals" placeholder="Search referrals" value={search} onChange={e=>setSearch(e.target.value)}/></label><select aria-label="Referral status" value={filter} onChange={e=>setFilter(e.target.value)}>{statusOptions.map(x=><option key={x}>{x}</option>)}</select></div><ul className={s.activity}>{visible.map(r=><li key={r.id}><button onClick={()=>setSelected(r.id)}><span className={s.person}>{r.name[0]}</span><span><b>{r.name}</b><small>{r.office} · {r.date}</small></span><em>{r.status}</em></button></li>)}</ul>{!visible.length&&<p>No matching referrals.</p>}{chosen&&<div className={s.detail}><h3>{chosen.name}</h3><label>Status <select value={chosen.status} onChange={e=>setReferrals(old=>old.map(r=>r.id===chosen.id?{...r,status:e.target.value}:r))}>{statusOptions.slice(1).map(x=><option key={x}>{x}</option>)}</select></label><button onClick={()=>setSelected(null)}>Close details</button></div>}</Panel>}
     {(section==="Network"||section==="Businesses")&&<Panel operational><h3>{admin?"Demo businesses":"Demo referral partners"}</h3><ul className={s.activity}>{["North Dental","Summit Orthodontics","Canyon Dental"].map((x,i)=><li key={x}><div><span className={s.person}>{x[0]}</span><span><b>{x}</b><small>{i+2} demo NFC cards</small></span><em>Active</em></div></li>)}</ul></Panel>}
     {section==="Activity"&&<Panel operational><h3>Platform activity</h3><p>Only synthetic audit events.</p>{["Demo workspace created","Demo card assigned","Demo billing reviewed"].map(x=><p key={x}><ShieldCheck size={15}/> {x}</p>)}</Panel>}
     {section==="Billing"&&<Panel operational><h3>Billing preview</h3><p>No Stripe connection or payment action.</p><strong className={s.count}>$50.00</strong><p>Illustrative standard plan</p></Panel>}
     {section==="Settings"&&<Panel operational><h3>Demo settings</h3><label className={s.toggle}><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Demo notifications</label><p>Changes stay in this local preview.</p></Panel>}
    </motion.div>
   </div></div>
  </div>
 </main></MotionConfig>
}
