// Local-only retrieval of the exact, pinned React Bits source; never commits vendor files.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, appendFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const web = fileURLToPath(new URL("../", import.meta.url));
const root = execFileSync("git", ["rev-parse","--show-toplevel"], { cwd:web, encoding:"utf8" }).trim();
const excludePath = execFileSync("git", ["rev-parse","--git-path","info/exclude"], { cwd:root, encoding:"utf8" }).trim();
const exclude = path.resolve(root, excludePath);
const target = path.join(web,"app","ui-lab","glass-v33-originals");
const marker = "/" + path.relative(root,target).split(path.sep).join("/") + "/";
const ref = "c58b18c20c0ef0e22a22b01fec3ae2ff59f5d5e3";
const upstream = "https://raw.githubusercontent.com/DavidHDev/react-bits/"+ref+"/";
const files = [
 ["LICENSE.md","LICENSE.md","4069ce9d0ef1a712c93d6ce48ade5d5667e0f5ee"],
 ["src/ts-default/Components/GlassSurface/GlassSurface.tsx","GlassSurface.tsx","ab10131ae51150a38d2300e1a511f8094e384d41"],
 ["src/ts-default/Components/GlassSurface/GlassSurface.css","GlassSurface.css","14c2c78fce085e4f48ee945efb1b38c466b6f334"],
 ["src/ts-default/Components/Dock/Dock.tsx","Dock.tsx","3725234d298abd06c7b8f91b862175147477fdbe"],
 ["src/ts-default/Components/Dock/Dock.css","Dock.css","60ca1b6a98500ac2b289a7bdd8ca825826c41ba5"]
];

if (!process.argv.includes("--accept-license")) {
 console.log("Read the upstream license before installing: https://github.com/DavidHDev/react-bits/blob/"+ref+"/LICENSE.md");
 console.log("Then run: node scripts/install-glass-v33-originals.mjs --accept-license");
 process.exit(0);
}
const current = await readFile(exclude,"utf8").catch(()=>"");
if (!current.split(/\r?\n/).includes(marker)) await appendFile(exclude,"\n"+marker+"\n");
const retrieved = await Promise.all(files.map(async ([from,to,expected])=>{
 const response = await fetch(upstream+from);
 if (!response.ok) throw new Error("Download failed: "+from+" "+response.status);
 const bytes = Buffer.from(await response.arrayBuffer());
 const hash = createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
 if (hash!==expected) throw new Error("Source hash mismatch: "+from);
 return [to,bytes];
}));
await mkdir(target,{recursive:true});
for(const [to,bytes] of retrieved) await writeFile(path.join(target,to),bytes);
await writeFile(path.join(target,"page.tsx"),'import { notFound } from "next/navigation";\nimport OriginalLab from "./OriginalLab";\nexport const metadata={title:"Local original glass components",robots:{index:false,follow:false}};\nexport default function Page(){if(process.env.NODE_ENV!=="development")notFound();return <OriginalLab/>;}\n');
await writeFile(path.join(target,"OriginalLab.tsx"),`"use client";
import { useRef,useState } from "react";
import { LayoutDashboard,Inbox,BarChart3,Network,Settings } from "lucide-react";
import GlassSurface from "./GlassSurface";
import Dock from "./Dock";
import { useReducedMotionPreference } from "../../../lib/reduced-motion";
export default function OriginalLab(){
 const [active,setActive]=useState("Overview");
 const [frost,setFrost]=useState(12);
 const [strength,setStrength]=useState(40);
 const [optics,setOptics]=useState(false);
 const reduced=useReducedMotionPreference();
 const photo=useRef<HTMLImageElement>(null);
 const items=[{name:"Overview",Icon:LayoutDashboard},{name:"Referrals",Icon:Inbox},{name:"Analytics",Icon:BarChart3},{name:"Network",Icon:Network},{name:"Settings",Icon:Settings}];
 return <main style={{padding:24,color:"#243b5a",background:"#edf2f5",minHeight:"100vh"}}>
 <h1>Exact React Bits component comparison</h1><p>Local-only source, synthetic data. Refraction is off by default.</p>
 <p><a href="/ui-lab/glass-v33">Return to V3.3 lab</a></p>
 <label>Frost <input type="range" min="0" max="24" value={frost} onChange={e=>setFrost(Number(e.target.value))}/></label>{" "}
 <label>Optical strength <input type="range" min="0" max="80" value={strength} onChange={e=>setStrength(Number(e.target.value))}/></label>{" "}
 <label><input type="checkbox" checked={optics} onChange={e=>setOptics(e.target.checked)}/> Enable experimental refraction</label>
 <div style={{position:"relative",overflow:"hidden",isolation:"isolate",borderRadius:24,minHeight:540,display:"grid",placeItems:"center",marginTop:20}}>
 <img ref={photo} alt="" src="/photos/workspace-bridge.webp" style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",zIndex:-1}}/>
 <GlassSurface width="min(85%, 480px)" height={230} borderRadius={24} blur={frost} backgroundOpacity={.65} refraction={optics&&!reduced} distortionScale={strength} backdrop={photo}>
 <div style={{padding:24,color:"#243b5a",background:"rgba(253,253,254,.84)",borderRadius:18,width:"100%"}}><h2>{active}</h2><p>Exact upstream GlassSurface component</p><strong style={{fontSize:38}}>248</strong><p>Demo referrals</p></div>
 </GlassSurface>
 <Dock position="bottom" theme="light" baseItemSize={48} magnification={reduced?48:64} bounce={!reduced} showLabels showIndicators items={items.map(({name,Icon})=>({icon:<Icon size={22}/>,label:name,active:active===name,onClick:()=>setActive(name)}))}/>
 </div></main>
}
`);
console.log("Original source verified and installed locally at "+target);
console.log("Restart next dev and open http://localhost:3000/ui-lab/glass-v33-originals");
