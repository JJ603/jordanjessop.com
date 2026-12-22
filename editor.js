"use strict";
const content=JSON.parse(JSON.stringify(window.SITE_CONTENT));
const media=JSON.parse(JSON.stringify(window.SITE_MEDIA));
media.galleryFolders=Object.assign(Object.create(null),media.galleryFolders||{});
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const select=$("collection");
function updateCollections(preferred=select.value){
 select.innerHTML=content.jobs.map(j=>'<option value="'+esc(j.id)+'">'+esc(j.title||"Untitled position")+(j.organization?' · '+esc(j.organization):"")+'</option>').join("")+'<option value="personal">Personal photography</option>';
 if([...select.options].some(o=>o.value===preferred))select.value=preferred;
 else if(!content.jobs.length)select.value="personal";
 if(typeof displayRows==="function")displayRows();
}
const list=()=>media.galleries[select.value]??(media.galleries[select.value]=[]);
function mediaFile(){return "window.SITE_MEDIA = "+JSON.stringify(media,null,2)+";\n"}
let mediaBusy=0,saveBusy=false;
let folderHandle=null,zipSource=null,zipReadHandle=null,showSourcePicker=false;
function setFolderStatus(message,error=false){$("gallery-folder-status").textContent=message;$("gallery-folder-status").classList.toggle("error",error)}
function showFolder(){
 const name=PhotoStorage.galleryFolder(media,select.value);
 $("gallery-folder").value=name;$("gallery-folder-path").textContent="assets/fieldwork/"+name+"/";
 setFolderStatus("");
}
function applyFolder(){
 const id=select.value,old=PhotoStorage.galleryFolder(media,id),requested=$("gallery-folder").value;
 const next=PhotoStorage.normalizeFolderName(requested);
 if(!next){setFolderStatus("Enter a valid folder name (1–80 characters, letters, numbers, hyphens and underscores).",true);$("gallery-folder").value=old;return false}
 if(next===old){$("gallery-folder").value=old;return true}
 if(next.toLowerCase()===old.toLowerCase()){setFolderStatus("Choose a name that differs by more than capitalization, so it works on Windows and GitHub.",true);$("gallery-folder").value=old;return false}
 const ids=new Set([...content.jobs.map(j=>j.id),"personal",...Object.keys(media.galleries),...Object.keys(media.galleryFolders)]);
 const conflict=[...ids].find(other=>other!==id&&PhotoStorage.galleryFolder(media,other).toLowerCase()===next.toLowerCase());
 if(conflict!==undefined){setFolderStatus("That folder name is already used by another gallery. Choose a unique name.",true);$("gallery-folder").value=old;return false}
 media.galleryFolders[id]=next;
 $("gallery-folder").value=next;$("gallery-folder-path").textContent="assets/fieldwork/"+next+"/";
 setFolderStatus("Folder name updated. Save your photo changes to apply it.");
 status("Gallery folder renamed in your pending changes. Save your photo changes to finish.");
 return true;
}
$("gallery-folder").addEventListener("change",applyFolder);
$("apply-folder").onclick=applyFolder;
$("gallery-folder").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();applyFolder()}});
function refreshZipSource(){
 const need=PhotoStorage.requiresExistingReads(media);
 $("zip-source-panel").hidden=!(need&&(typeof window.showDirectoryPicker!=="function"||showSourcePicker));
}
$("zip-source").onchange=e=>{
 const files=[...e.target.files],map=new Map();
 for(const f of files){const parts=f.webkitRelativePath.split("/");if(parts.length>1)map.set(parts.slice(1).join("/"),f)}
 if(!map.has("index.html")||!map.has("content.js")||!map.has("media.js")){
  zipSource=null;$("zip-source-status").textContent="Please select your dist folder (the one containing index.html).";return;
 }
 zipSource=map;$("zip-source-status").textContent="Website folder selected. You can now download the photo update ZIP.";
};
async function readSelectedAsset(src){
 const key=PhotoStorage.localAssetParts(src).join("/");
 const file=zipSource?.get(key);
 if(!file)throw new Error("Cannot find "+src+" in the selected folder. Select the original dist folder containing this image.");
 return new Uint8Array(await file.arrayBuffer());
}
function size(){
 const list=Object.values(media.galleries||{}).flat();
 const embedded=list.filter(p=>PhotoStorage.isEmbedded(p.src));
 const backgrounds=Object.values(media.backgrounds||{}).filter(PhotoStorage.isEmbedded);
 const unique=new Set([...embedded.map(p=>p.src),...backgrounds]);
 const approx=[...unique].reduce((n,src)=>n+Math.max(0,(src.length-src.indexOf(",")-1)*.75),0)/1048576;
 $("media-size").textContent=list.length+" gallery photograph"+(list.length===1?"":"s")+" · "+(embedded.length+backgrounds.length)+" new or embedded image reference"+(embedded.length+backgrounds.length===1?"":"s")+" to save"+(unique.size?" (about "+approx.toFixed(1)+" MB of image data).":".")+" Photos will be stored individually, not inside media.js.";
 if(PhotoStorage.requiresExistingReads(media))$("media-size").textContent+=" Existing photos will be copied to their renamed folders.";
 $("media-size").classList.remove("warning");refreshZipSource();
}
function status(s){$("media-status").textContent=s;size()}
function refreshSaveButtons(){
 const busy=mediaBusy>0||saveBusy;
 $("save-media").disabled=busy||typeof window.showDirectoryPicker!=="function";
 $("download-media-zip").disabled=busy;
}
function markImport(delta){mediaBusy+=delta;refreshSaveButtons()}
function displayRows(){
  showFolder();
  $("rows").innerHTML=list().length?list().map((p,i)=>'<div class="edit-row"><img src="'+esc(p.src)+'" alt="'+esc(p.alt||"Photo preview")+'"><div><label for="alt'+i+'">Alt text (describe the photo)</label><input id="alt'+i+'" value="'+esc(p.alt)+'"><label for="cap'+i+'">Caption</label><input id="cap'+i+'" value="'+esc(p.caption)+'"><div class="edit-toolbar"><button class="btn btn-outline" data-move="'+i+'" data-direction="-1" '+(i===0?"disabled":"")+'>Move earlier</button><button class="btn btn-outline" data-move="'+i+'" data-direction="1" '+(i===list().length-1?"disabled":"")+'>Move later</button><button class="btn btn-outline" data-remove="'+i+'">Remove</button></div></div></div>').join(""):"<p>No photos in this collection yet.</p>";
  list().forEach((p,i)=>{$("alt"+i).oninput=e=>{p.alt=e.target.value};$("cap"+i).oninput=e=>{p.caption=e.target.value}});
  document.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{list().splice(+b.dataset.remove,1);displayRows();status("Photo removed from your pending changes.")});
  document.querySelectorAll("[data-move]").forEach(b=>b.onclick=()=>{const i=+b.dataset.move,to=i+(+b.dataset.direction);if(to>=0&&to<list().length){[list()[i],list()[to]]=[list()[to],list()[i]];displayRows()}});
  size();
}
async function encodePhoto(file,maxSize=1600){
 if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Please choose a JPG, PNG or WebP image.");
 const url=URL.createObjectURL(file);
 try{const img=new Image();img.src=url;await img.decode();const scale=Math.min(1,maxSize/Math.max(img.width,img.height));const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext("2d");ctx.fillStyle="#f5f5ef";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL("image/jpeg",.82)}finally{URL.revokeObjectURL(url)}
}
select.onchange=displayRows;
$("files").onchange=async e=>{const files=[...e.target.files];if(!files.length)return;const target=list();e.target.disabled=true;markImport(1);status("Preparing photographs…");let failed=0;for(const f of files){try{target.push({src:await encodePhoto(f),alt:"",caption:""})}catch{failed++}}e.target.value="";e.target.disabled=false;markImport(-1);displayRows();status((files.length-failed)+" photograph(s) added."+(failed?" "+failed+" file(s) could not be opened.":""))};
const page=()=> $("background-page").value;
function backgroundPreview(){$("background-preview").src=media.backgrounds[page()]||"assets/landscape.jpg"}
$("background-page").onchange=backgroundPreview;
$("background-file").onchange=async e=>{const f=e.target.files[0];if(!f)return;const target=page();e.target.disabled=true;markImport(1);try{media.backgrounds[target]=await encodePhoto(f,1800);status("Background updated. Save your photo changes before closing the editor.")}catch(err){status(err.message)}finally{e.target.value="";e.target.disabled=false;markImport(-1);backgroundPreview()}};
$("reset-background").onclick=()=>{media.backgrounds[page()]="assets/landscape.jpg";backgroundPreview();status("Starter background restored.")};
$("all-backgrounds").onclick=()=>{const src=media.backgrounds[page()];Object.keys(media.backgrounds).forEach(k=>media.backgrounds[k]=src);status("Current background applied to all pages.")};
function download(text,filename){const url=URL.createObjectURL(new Blob([text],{type:"text/javascript"}));const a=document.createElement("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function downloadBlob(blob,filename){
 const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function sayError(error){
 if(error?.name==="AbortError"){status("Folder selection cancelled. Your changes are still in the editor.");return}
 status((error?.message||"Saving failed.")+" You can still try Download photo update ZIP. Your pending changes are retained.");
}
function setSaving(value){
 saveBusy=value;refreshSaveButtons();
 for(const id of ["files","background-file","collection","gallery-folder","apply-folder","background-page","reset-background","all-backgrounds","zip-source"])$(id).disabled=value;
 if(value){
  for(const el of $("rows").querySelectorAll("input,button")){el.dataset.saveDisabled=String(el.disabled);el.disabled=true}
 }else{
  for(const el of $("rows").querySelectorAll("[data-save-disabled]")){el.disabled=el.dataset.saveDisabled==="true";delete el.dataset.saveDisabled}
 }
}
$("save-media").onclick=async()=>{
 if(saveBusy||mediaBusy||!applyFolder())return;
 if(typeof window.showDirectoryPicker!=="function"){status("Direct folder saving is not available in this browser. Use Download photo update ZIP.");return}
 try{
  // Request the folder from the actual click, before doing async image conversion.
  if(!folderHandle){folderHandle=await window.showDirectoryPicker({mode:"readwrite",id:"jordan-jessop-website"})}
  await PhotoStorage.validateFolder(folderHandle);
  setSaving(true);status("Preparing individual photo files…");
  const pkg=await PhotoStorage.buildPackage(media,{readExisting:src=>PhotoStorage.readAsset(folderHandle,src)});
  await PhotoStorage.writePackage(folderHandle,pkg,(i,n)=>{$("media-status").textContent="Saving files ("+i+" of "+n+")…"});
  Object.assign(media,pkg.manifest);displayRows();backgroundPreview();
  status("Saved successfully to "+folderHandle.name+": "+pkg.newImages+" image file"+(pkg.newImages===1?"":"s")+" and media.js. Refresh index.html to see your changes. Reopen this editor from that folder for your next editing session.");
 }catch(err){folderHandle=null;sayError(err)}finally{setSaving(false)}
};
$("download-media-zip").onclick=async()=>{
 if(saveBusy||mediaBusy||!applyFolder())return;
 try{
  let readExisting;
  if(PhotoStorage.requiresExistingReads(media)){
   if(zipSource)readExisting=readSelectedAsset;
   else if(folderHandle)readExisting=src=>PhotoStorage.readAsset(folderHandle,src);
   else if(zipReadHandle)readExisting=src=>PhotoStorage.readAsset(zipReadHandle,src);
   else if(typeof window.showDirectoryPicker==="function"){
    try{
     zipReadHandle=await window.showDirectoryPicker({mode:"read",id:"jordan-jessop-photo-source"});
     await PhotoStorage.validateFolder(zipReadHandle);
     readExisting=src=>PhotoStorage.readAsset(zipReadHandle,src);
    }catch(error){zipReadHandle=null;showSourcePicker=true;refreshZipSource();throw error}
   }else{
    showSourcePicker=true;refreshZipSource();status("Select your existing dist folder above so the editor can copy your existing photographs, then click Download photo update ZIP again.");return;
   }
  }
  setSaving(true);status("Preparing your individual images and photo update ZIP…");
  const pkg=await PhotoStorage.buildPackage(media,{readExisting});const blob=PhotoStorage.zipBlob(pkg.files);
  downloadBlob(blob,"Jordan_Jessop_Photo_Update.zip");
  status("ZIP downloaded ("+pkg.newImages+" image files plus media.js). Extract its contents into your existing dist folder, merge assets, replace media.js, then refresh index.html. Keep this editor open until you have checked the updated website.");
 }catch(err){zipReadHandle=null;sayError(err)}finally{setSaving(false)}
};
if(typeof window.showDirectoryPicker!=="function"){
 $("save-folder-help").textContent="Direct folder saving is unavailable in this browser. Download the photo update ZIP, extract it into your existing dist folder, merge assets and replace media.js.";
}
refreshSaveButtons();
function renderEssays(){
 $("essays").innerHTML=content.ideas.length?content.ideas.map((a,i)=>'<div class="essay-editor"><label for="title'+i+'">Title</label><input id="title'+i+'" value="'+esc(a.title)+'"><label for="date'+i+'">Publication date</label><input id="date'+i+'" type="date" value="'+esc(a.date)+'"><label for="excerpt'+i+'">Short summary</label><textarea id="excerpt'+i+'">'+esc(a.excerpt)+'</textarea><label for="body'+i+'">Body</label><textarea id="body'+i+'" style="min-height:190px">'+esc(a.paragraphs.join("\n\n"))+'</textarea><button class="btn btn-outline" data-delete-essay="'+i+'">Remove essay</button></div>').join(""):"<p>No essays yet.</p>";
 content.ideas.forEach((a,i)=>{for(const key of ["title","date","excerpt"]){$(key+i).oninput=e=>{a[key]=e.target.value}}$("body"+i).oninput=e=>{a.paragraphs=e.target.value.split(/\n\s*\n/)}});
 document.querySelectorAll("[data-delete-essay]").forEach(b=>b.onclick=()=>{content.ideas.splice(+b.dataset.deleteEssay,1);renderEssays()});
}
$("add-essay").onclick=()=>{const today=new Date(),date=today.getFullYear()+"-"+String(today.getMonth()+1).padStart(2,"0")+"-"+String(today.getDate()).padStart(2,"0");content.ideas.push({id:"essay-"+Date.now(),title:"",date,excerpt:"",paragraphs:[""]});renderEssays();$("title"+(content.ideas.length-1)).focus()};
function setContentStatus(message,error=false){
 for(const id of ["content-status","content-status-top"]){$(id).textContent=message;$(id).classList.toggle("error",error)}
}
function saveContent(){
 const incomplete=content.jobs.find(j=>!j.title.trim()||!j.organization.trim()||!j.dates.trim());
 if(incomplete){setContentStatus("Please complete the job title, organization and dates for each position before saving.",true);return}
 if(content.education.some(e=>!e.degree.trim()||!e.school.trim())){setContentStatus("Please enter a degree and school for every education entry.",true);return}
 if(content.publications.some(p=>!p.title.trim()||!p.citation.trim())){setContentStatus("Please enter a title and citation for every publication.",true);return}
 if(content.ideas.some(a=>!a.title.trim()||!a.date||!a.paragraphs.some(p=>p.trim()))){setContentStatus("Please give each scientific essay a title, date and body before saving.",true);return}
 const saved=JSON.parse(JSON.stringify(content));
 for(const j of saved.jobs){j.details=cleanLines(j.details);j.topics=cleanLines(j.topics)}
 saved.expertise=cleanLines(saved.expertise);saved.awards=cleanLines(saved.awards);saved.about=cleanLines(saved.about);
 download("window.SITE_CONTENT = "+JSON.stringify(saved,null,2)+";\n","content.js");
 setContentStatus("Downloaded content.js. Replace your website's existing content.js with this copy, then refresh index.html.");
}
$("save-content").onclick=saveContent;$("save-content-top").onclick=saveContent;

const cleanLines=lines=>(lines||[]).map(s=>String(s).trim()).filter(Boolean);
const splitLines=v=>v.split(/\r?\n/);
const splitParagraphs=v=>v.split(/\n\s*\n/);
const jobFields=[
 ["title","Job title",false,true],["organization","Organization / employer",false,true],["unit","Division or unit",false,false],
 ["location","Location",false,false],["dates","Employment dates",false,true],["domain","Field / specialty",false,false],
 ["summary","Short résumé summary",true,false],["details","Responsibilities and accomplishments (one per line)",true,false],["topics","Skills or expertise tags (one per line)",true,false]
];
function field(prefix,key,label,value,multi=false,required=false,placeholder=""){
 const id=prefix+"-"+key;
 return '<div class="'+(multi?'full':'')+'"><label for="'+id+'">'+esc(label)+(required?' <span aria-hidden="true">*</span>':"")+'</label>'+(multi?'<textarea id="'+id+'" placeholder="'+esc(placeholder)+'">'+esc(value)+'</textarea>':'<input id="'+id+'" value="'+esc(value)+'" placeholder="'+esc(placeholder)+'" '+(required?'required':'')+'>')+'</div>';
}
function jobLabel(j){return j.title.trim()||"New position"}
function metaLabel(j){return [j.organization,j.dates].filter(Boolean).join(" · ")}
function renderJobs(openIds=null){
 if(openIds===null)openIds=new Set([...$("jobs").querySelectorAll("details[open]")].map(d=>d.dataset.jobId));
 $("jobs").innerHTML=content.jobs.length?content.jobs.map((j,i)=>{
 const prefix="job"+i;
 return '<details class="position-editor" data-job-id="'+esc(j.id)+'" '+(openIds.has(j.id)?"open":"")+'><summary><span><span class="position-label" id="'+prefix+'-label">'+esc(jobLabel(j))+'</span><span class="position-meta" id="'+prefix+'-meta">'+esc(metaLabel(j))+'</span></span></summary><div class="position-fields"><div class="field-grid">'+jobFields.map(([key,label,multi,required])=>field(prefix,key,label,Array.isArray(j[key])?j[key].join("\n"):j[key],multi,required,key==="dates"?"Jan 2027 – Present":"")).join("")+'</div><div class="edit-toolbar"><button class="btn btn-outline" data-job-move="'+i+'" data-step="-1" '+(i===0?"disabled":"")+'>Move earlier</button><button class="btn btn-outline" data-job-move="'+i+'" data-step="1" '+(i===content.jobs.length-1?"disabled":"")+'>Move later</button><button class="btn btn-outline" data-job-gallery="'+i+'">Edit photo gallery</button><button class="btn btn-outline" data-job-delete="'+i+'">Remove job</button></div></div></details>'
 }).join(""):"<p>No positions yet. Add a job to start building your résumé.</p>";
 content.jobs.forEach((j,i)=>{
 const prefix="job"+i;
 for(const [key] of jobFields){
  const el=$(prefix+"-"+key);
  el.addEventListener("input",()=>{
   j[key]=(key==="details"||key==="topics")?splitLines(el.value):el.value;
   $(prefix+"-label").textContent=jobLabel(j);$(prefix+"-meta").textContent=metaLabel(j);
  });
  if(key==="title"||key==="organization")el.addEventListener("change",()=>updateCollections());
 }
 });
 document.querySelectorAll("[data-job-move]").forEach(b=>b.onclick=()=>{const i=+b.dataset.jobMove,to=i+(+b.dataset.step);if(to<0||to>=content.jobs.length)return;[content.jobs[i],content.jobs[to]]=[content.jobs[to],content.jobs[i]];renderJobs();updateCollections();$("job-status").textContent="Position reordered."});
 document.querySelectorAll("[data-job-delete]").forEach(b=>b.onclick=()=>{const i=+b.dataset.jobDelete,j=content.jobs[i];if(!confirm("Remove "+jobLabel(j)+" from the résumé? The associated photographs will be retained in media.js."))return;content.jobs.splice(i,1);renderJobs();updateCollections();$("job-status").textContent="Position removed from pending résumé changes. Its photos are retained."});
 document.querySelectorAll("[data-job-gallery]").forEach(b=>b.onclick=()=>{const j=content.jobs[+b.dataset.jobGallery];updateCollections(j.id);$("photo-section").scrollIntoView({behavior:"smooth"});select.focus({preventScroll:true})});
}
function newId(){
 let id;
 do{id="job-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8)}while(content.jobs.some(j=>j.id===id)||Object.hasOwn(media.galleries,id));
 return id;
}
$("add-job").onclick=()=>{
 const job={id:newId(),title:"",organization:"",unit:"",location:"",dates:"",domain:"",summary:"",details:[],topics:[]};
 content.jobs.unshift(job);renderJobs(new Set([job.id]));updateCollections(job.id);
 $("job0-title").focus();$("job-status").textContent="New position added. Fill in the details, then download content.js.";
};
const profileFields=[["tagline","Homepage tagline",false],["location","Location",false],["summary","Professional summary",true],["about","About me (separate paragraphs with a blank line)",true],["expertise","Areas of expertise (one per line)",true],["contact","Public contact email (optional)",false]];
$("profile-fields").innerHTML='<div class="field-grid">'+profileFields.map(([key,label,multi])=>field("profile",key,label,Array.isArray(content[key])?content[key].join(key==="about"?"\n\n":"\n"):content[key],multi,false)).join("")+'</div>';
for(const [key] of profileFields){$("profile-"+key).oninput=e=>{content[key]=key==="expertise"?splitLines(e.target.value):key==="about"?splitParagraphs(e.target.value):e.target.value}}
const records={
 education:{fields:[["degree","Degree",false,true],["school","School / university",false,true],["date","Year or dates",false,false],["detail","Thesis, focus or additional detail",true,false]],newItem:()=>({degree:"",school:"",date:"",detail:""})},
 publications:{fields:[["title","Publication title",false,true],["citation","Citation",false,true],["detail","Description",true,false]],newItem:()=>({title:"",citation:"",detail:""})}
};
function renderRecords(type){
 const config=records[type],list=content[type];
 $(type).innerHTML=list.length?list.map((item,i)=>'<div class="record"><div class="field-grid">'+config.fields.map(([key,label,multi,required])=>field(type+i,key,label,item[key],multi,required)).join("")+'</div><div class="edit-toolbar"><button class="btn btn-outline" data-record-type="'+type+'" data-record-index="'+i+'" data-record-step="-1" '+(i===0?"disabled":"")+'>Move earlier</button><button class="btn btn-outline" data-record-type="'+type+'" data-record-index="'+i+'" data-record-step="1" '+(i===list.length-1?"disabled":"")+'>Move later</button><button class="btn btn-outline" data-record-type="'+type+'" data-record-remove="'+i+'">Remove</button></div></div>').join(""):"<p>No entries yet.</p>";
 list.forEach((item,i)=>{for(const [key] of config.fields){$(type+i+"-"+key).oninput=e=>item[key]=e.target.value}});
 document.querySelectorAll('[data-record-type="'+type+'"]').forEach(b=>b.onclick=()=>{
 if(b.dataset.recordRemove!==undefined)list.splice(+b.dataset.recordRemove,1);
 else{const i=+b.dataset.recordIndex,to=i+(+b.dataset.recordStep);if(to<0||to>=list.length)return;[list[i],list[to]]=[list[to],list[i]]}
 renderRecords(type);
 });
}
$("add-education").onclick=()=>{content.education.push(records.education.newItem());renderRecords("education");$("education"+(content.education.length-1)+"-degree").focus()};
$("add-publication").onclick=()=>{content.publications.push(records.publications.newItem());renderRecords("publications");$("publications"+(content.publications.length-1)+"-title").focus()};
$("awards").value=content.awards.join("\n");$("awards").oninput=e=>{content.awards=splitLines(e.target.value)};
renderJobs(new Set());renderRecords("education");renderRecords("publications");updateCollections();backgroundPreview();renderEssays();
