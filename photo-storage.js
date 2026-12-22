/* Standalone, dependency-free photo storage for the local website editor. */
(function(root){
"use strict";
const encoder=new TextEncoder();
const MEDIA_PATH="media.js";
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function hex(bytes){return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")}
async function checksum(bytes){
 if(root.crypto&&root.crypto.subtle){try{return hex(new Uint8Array(await root.crypto.subtle.digest("SHA-256",bytes))).slice(0,40)}catch{}}
 // Deterministic fallback for browsers without Web Crypto.
 let a=0x811c9dc5,b=0x9e3779b9;for(const v of bytes){a=Math.imul(a^v,0x01000193);b=Math.imul(b^v,0x85ebca6b)}
 return [bytes.length,a>>>0,b>>>0,crc32(bytes)].map(x=>x.toString(16)).join("-");
}
const RESERVED=/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
function validFolderName(value){return typeof value==="string"&&/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(value)&&!RESERVED.test(value)}
function normalizeFolderName(raw){
 const name=String(raw??"").trim().replace(/\s+/g,"-");
 return validFolderName(name)?name:null;
}
function defaultFolder(id){
 const raw=String(id||"gallery");
 if(validFolderName(raw))return raw;
 const stem=raw.toLowerCase().replace(/[^a-z0-9_-]+/g,"-").replace(/^[^a-z0-9]+/,"").replace(/-+$/g,"").slice(0,55)||"gallery";
 return stem+"-"+crc32(encoder.encode(raw)).toString(16).padStart(8,"0");
}
function own(obj,key){return obj!=null&&Object.prototype.hasOwnProperty.call(obj,key)}
function explicitFolder(media,id){
 const v=own(media.galleryFolders,id)?media.galleryFolders[id]:null;
 return validFolderName(v)?v:null;
}
function galleryFolder(media,id){
 const custom=explicitFolder(media,id);if(custom)return custom;
 // Recover the name from already existing folder-based photos (including old editor exports).
 const folders=new Set();
 for(const p of media.galleries?.[id]||[]){
  const m=typeof p.src==="string"&&/^assets\/fieldwork\/([^/]+)\/[^/]+$/.exec(p.src);
  if(m&&validFolderName(m[1]))folders.add(m[1]);
 }
 if(folders.size===1)return [...folders][0];
 return defaultFolder(id);
}
function needsMove(media,id,src){
 const custom=explicitFolder(media,id);
 return !!custom&&typeof src==="string"&&src.startsWith("assets/")&&!src.startsWith("assets/fieldwork/"+custom+"/");
}
function requiresExistingReads(media){
 return Object.entries(media.galleries||{}).some(([id,photos])=>photos.some(p=>needsMove(media,id,p.src)));
}
function localAssetParts(src){
 if(typeof src!=="string"||!src.startsWith("assets/"))throw new Error("Only existing website assets may be copied.");
 const raw=src.split("/");
 let parts;
 try{parts=raw.map(p=>decodeURIComponent(p))}catch{throw new Error("An existing image has an invalid file path: "+src)}
 if(parts[0]!=="assets"||parts.length<2||parts.some(p=>!p||p==="."||p===".."||/[\\/\u0000-\u001f:]/.test(p)))throw new Error("An unsafe image path cannot be copied: "+src);
 return parts;
}
async function readAsset(dir,src){
 const parts=localAssetParts(src);
 try{
  let current=dir;
  for(const part of parts.slice(0,-1))current=await current.getDirectoryHandle(part);
  const handle=await current.getFileHandle(parts.at(-1));return new Uint8Array(await (await handle.getFile()).arrayBuffer());
 }catch{throw new Error("Cannot find existing image in the selected website folder: "+src+". Choose the correct dist folder and make sure the original files are still there.")}
}
function isEmbedded(src){return typeof src==="string"&&src.startsWith("data:")}
function decodeImage(src){
 const comma=src.indexOf(",");
 if(comma<0)throw new Error("An embedded photo could not be decoded. Keep your original media.js as a backup.");
 const header=src.slice(0,comma).toLowerCase();const match=/^data:image\/(jpeg|jpg|png|webp|gif);base64$/.exec(header);
 if(!match)throw new Error("One embedded image has an unsupported format. No files have been saved.");
 let binary;
 try{binary=atob(src.slice(comma+1))}catch{throw new Error("An embedded image is damaged or incomplete. No files have been saved.")}
 if(!binary.length)throw new Error("One image is empty. No files have been saved.");
 const bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 return {bytes,ext:match[1]==="jpeg"?"jpg":match[1]};
}
async function buildPackage(input,{readExisting}={}){
 if(!input||typeof input!=="object")throw new Error("Your photo data could not be read.");
 // Snapshot metadata without duplicating the (possibly large) encoded image strings.
 const media={...input,backgrounds:{...input.backgrounds},galleryFolders:{...input.galleryFolders},galleries:Object.fromEntries(Object.entries(input.galleries||{}).map(([id,photos])=>{
  if(!Array.isArray(photos))throw new Error("A photo collection is not in the expected format.");
  return [id,photos.map(p=>({...p}))];
 }))};
 const manifest={...media,galleries:Object.create(null),galleryFolders:Object.assign(Object.create(null),media.galleryFolders)};
 const assets=new Map(),decoded=new Map(),existing=new Map();let copiedImages=0;
 async function assetPath(image,dir,kind){
  const path=dir+"/"+kind+"-"+image.key+"."+image.ext;
  if(!assets.has(path))assets.set(path,image.bytes);
  return path;
 }
 async function externalize(src,dir,kind){
  if(!isEmbedded(src))return src;
  let image=decoded.get(src);
  if(!image){const {bytes,ext}=decodeImage(src);image={bytes,ext,key:await checksum(bytes)};decoded.set(src,image)}
  return assetPath(image,dir,kind);
 }
 async function relocate(src,dir){
  if(typeof readExisting!=="function")throw new Error("Renaming a gallery with existing images requires selecting the original website folder first.");
  let image=existing.get(src);
  if(!image){
   const parts=localAssetParts(src);let ext=(parts.at(-1).split(".").at(-1)||"").toLowerCase();
   if(!/^(?:jpeg|jpg|png|webp|gif|avif|bmp|tif|tiff)$/.test(ext))throw new Error("Unsupported existing photograph format: "+src);
   if(ext==="jpeg")ext="jpg";
   const bytes=await readExisting(src);
   if(!(bytes instanceof Uint8Array)||!bytes.length)throw new Error("Could not read existing photograph: "+src);
   image={bytes,ext,key:await checksum(bytes)};existing.set(src,image);
  }
  const before=assets.size,output=await assetPath(image,dir,"photo");
  if(assets.size>before)copiedImages++;
  return output;
 }
 for(const [id,photos] of Object.entries(media.galleries)){
  const name=galleryFolder(media,id),dir="assets/fieldwork/"+name,entries=[];
  if(explicitFolder(media,id))manifest.galleryFolders[id]=name;
  for(const p of photos){
    const src=needsMove(media,id,p.src)?await relocate(p.src,dir):await externalize(p.src,dir,"photo");
    entries.push({...p,src});
  }
  manifest.galleries[id]=entries;
 }
 for(const [page,src] of Object.entries(media.backgrounds))manifest.backgrounds[page]=await externalize(src,"assets/backgrounds","background");
 const manifestText="/* Photo paths, folder names and captions. Generated by your website editor. */\nwindow.SITE_MEDIA = "+JSON.stringify(manifest,null,2)+";\n";
 const assetBytes=[...assets.values()].reduce((n,b)=>n+b.length,0);
 const files=[...assets.entries()].map(([path,data])=>({path,data}));
 files.push({path:MEDIA_PATH,data:encoder.encode(manifestText)});
 return {manifest,manifestText,files,newImages:assets.size,assetBytes,copiedImages};
}
function zipBlob(files){
 if(files.length>65535)throw new Error("Too many files for one ZIP. Use direct folder saving instead.");
 const local=[],central=[];let offset=0,centralSize=0;
 const now=new Date(),yr=Math.max(1980,Math.min(2107,now.getFullYear()));
 const dosDate=((yr-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate(),dosTime=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
 for(const {path,data} of files){
  const name=encoder.encode(path),len=data.byteLength,crc=crc32(data);
  if(name.length>65535||len>0xffffffff||offset+30+name.length+len>0xffffffff)throw new Error("This photo archive is too large for one ZIP. Use direct folder saving.");
  const h=new Uint8Array(30),v=new DataView(h.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x0800,true);v.setUint16(8,0,true);v.setUint16(10,dosTime,true);v.setUint16(12,dosDate,true);v.setUint32(14,crc,true);v.setUint32(18,len,true);v.setUint32(22,len,true);v.setUint16(26,name.length,true);
  const c=new Uint8Array(46),cv=new DataView(c.buffer);
  cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint16(10,0,true);cv.setUint16(12,dosTime,true);cv.setUint16(14,dosDate,true);cv.setUint32(16,crc,true);cv.setUint32(20,len,true);cv.setUint32(24,len,true);cv.setUint16(28,name.length,true);cv.setUint32(42,offset,true);
  local.push(h,name,data);central.push(c,name);offset+=h.length+name.length+len;centralSize+=c.length+name.length;
 }
 if(offset+centralSize>0xffffffff)throw new Error("This photo archive is too large for one ZIP. Use direct folder saving.");
 const end=new Uint8Array(22),ev=new DataView(end.buffer);
 ev.setUint32(0,0x06054b50,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);
 return new Blob([...local,...central,end],{type:"application/zip"});
}
async function validateFolder(dir){
 try{await dir.getFileHandle("index.html");await dir.getFileHandle("media.js");await dir.getFileHandle("content.js")}catch{throw new Error("That is not your website folder. Choose the dist folder that contains index.html, content.js and media.js.")}
}
async function writePackage(dir,pkg,onProgress=()=>{}){
 await validateFolder(dir);
 for(const [i,{path,data}] of pkg.files.entries()){
  const parts=path.split("/");
  let current=dir;
  for(const part of parts.slice(0,-1)){current=await current.getDirectoryHandle(part,{create:true})}
  const handle=await current.getFileHandle(parts[parts.length-1],{create:true});
  const writer=await handle.createWritable();
  try{await writer.write(data);await writer.close()}catch(err){try{await writer.abort()}catch{}throw err}
  onProgress(i+1,pkg.files.length);
 }
}
const api={buildPackage,zipBlob,writePackage,validateFolder,isEmbedded,normalizeFolderName,galleryFolder,requiresExistingReads,readAsset,localAssetParts,needsMove};
if(typeof module==="object"&&module.exports)module.exports=api;
else root.PhotoStorage=api;
})(typeof globalThis!=="undefined"?globalThis:window);
