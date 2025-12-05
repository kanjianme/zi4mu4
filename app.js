const state={images:[],params:{fontFamily:"'Noto Sans SC','Microsoft YaHei','PingFang SC','Arial',sans-serif",fontWeight:"bold",fontSize:40,fontColor:"#000000",textAlign:"center",maxWidthPercent:85,lineHeight:1.2,marginTop:20,marginBottom:20,marginLeft:40,marginRight:40,bgStrip:true,bgStripPadding:10,watermarkEnabled:false,watermarkText:"",previewScale:100},history:[],redo:[]};
const canvas=document.getElementById('previewCanvas');
const ctx=canvas.getContext('2d');
const overlay=document.getElementById('overlay');
const fileInput=document.getElementById('fileInput');
const chooseBtn=document.getElementById('chooseBtn');
const uploadArea=document.getElementById('upload');
const subtitleInput=document.getElementById('subtitleInput');
const controls={fontFamily:document.getElementById('fontFamily'),fontWeight:document.getElementById('fontWeight'),fontSize:document.getElementById('fontSize'),fontColor:document.getElementById('fontColor'),watermarkEnabled:document.getElementById('watermarkEnabled'),watermarkText:document.getElementById('watermarkText'),autoSplit:document.getElementById('autoSplit')};
const resetParamsBtn=document.getElementById('resetParams');
const downloadPNGBtn=document.getElementById('downloadPNG');
const downloadJPEGBtn=document.getElementById('downloadJPEG');
const replaceImageBtn=document.getElementById('replaceImage');
const previewScaleInput=document.getElementById('previewScale');

function setCanvasSize(w,h){const maxW=Math.min(window.innerWidth*0.9,document.querySelector('.preview').clientWidth*0.9);const maxH=Math.min(window.innerHeight*0.9,document.querySelector('.preview').clientHeight*0.9);const base=Math.min(maxW/w,maxH/h);const ratio=base*(state.params.previewScale/100);canvas.width=Math.floor(w*ratio);canvas.height=Math.floor(h*ratio);overlay.style.width=canvas.width+'px';overlay.style.height=canvas.height+'px';}

function toRGBA(hex,alpha){const h=hex.replace('#','');const bigint=parseInt(h.length===3?h.split('').map(x=>x+x).join(''):h,16);const r=(bigint>>16)&255;const g=(bigint>>8)&255;const b=bigint&255;return `rgba(${r},${g},${b},${alpha})`;}

function measureTextWidth(text){ctx.save();ctx.font=`${state.params.fontWeight} ${state.params.fontSize}px ${state.params.fontFamily}`;const width=ctx.measureText(text).width;ctx.restore();return width;}

function wrapLines(lines,availableWidth){const out=[];for(const line of lines){let current='';for(let i=0;i<line.length;i++){const ch=line[i];const next=current+ch;const w=measureTextWidth(next);if(w>availableWidth&&current.length>0){out.push(current);current=ch;}else{current=next;}}if(current.length>0)out.push(current);}return out;}

function drawCroppedBottomStrip(c,img,dx,dy,dw,dh){const sw=img.naturalWidth;const sh=img.naturalHeight;const sliceH=Math.max(1,Math.floor(sh*0.12));const sy=sh-sliceH;c.drawImage(img,0,sy,sw,sliceH,dx,dy,dw,dh);}

function drawTextLine(c,text,y,imgW,srcImg){c.save();c.font=`${state.params.fontWeight} ${state.params.fontSize}px ${state.params.fontFamily}`;c.textBaseline='top';const lineWidth=c.measureText(text).width;const pad=state.params.bgStripPadding;const dw=lineWidth+pad*2;const xBg=(imgW-dw)/2;drawCroppedBottomStrip(c,srcImg,xBg,y-pad,dw,state.params.fontSize*state.params.lineHeight+pad*2);c.fillStyle=state.params.fontColor;const drawX=(imgW-lineWidth)/2;c.fillText(text,drawX,y);c.restore();}

function computeLayoutBase(){if(state.images.length===0)return null;const base=state.images[0];const w=base.naturalWidth;const h=base.naturalHeight;return{w,h,base};}
function computeLayoutText(){const base=state.images[0];const w=base.naturalWidth;const h=base.naturalHeight;const maxWidth=Math.floor(w*state.params.maxWidthPercent/100)-state.params.marginLeft-state.params.marginRight;const raw=subtitleInput.value.split(/\r?\n/).filter(x=>x.trim().length>0);const lines=wrapLines(raw,maxWidth);const blockH=lines.length*state.params.fontSize*state.params.lineHeight + lines.length*state.params.bgStripPadding*2;const startY=Math.max(state.params.marginTop,h-state.params.marginBottom-blockH);return{w,h,lines,startY,base};}
function computeLayoutMulti(){const base=state.images[0];const w=base.naturalWidth;const h=base.naturalHeight;const count=Math.max(0,state.images.length-1);const reserve=Math.floor(h*0.12);const blockH=count*(state.params.fontSize*state.params.lineHeight + state.params.bgStripPadding*2);const startY=Math.max(state.params.marginTop,h-state.params.marginBottom-reserve-blockH);return{w,h,startY,base,count};}

function computeAutoBgColor(img){const sampleW=120;const sampleH=Math.floor(sampleW*img.naturalHeight/img.naturalWidth);const c=document.createElement('canvas');c.width=sampleW;c.height=sampleH;const g=c.getContext('2d');g.drawImage(img,0,0,sampleW,sampleH);const bottomH=Math.max(1,Math.floor(sampleH*0.12));const data=g.getImageData(0,sampleH-bottomH,sampleW,bottomH).data;let r=0,gc=0,b=0,count=0;for(let i=0;i<data.length;i+=4){r+=data[i];gc+=data[i+1];b+=data[i+2];count++;}r=Math.floor(r/count);gc=Math.floor(gc/count);b=Math.floor(b/count);const hex=(n)=>n.toString(16).padStart(2,'0');return `#${hex(r)}${hex(gc)}${hex(b)}`;}

function render(){if(state.images.length===0){ctx.clearRect(0,0,canvas.width,canvas.height);return;}const base=state.images[0];const w=base.naturalWidth;const h=base.naturalHeight;setCanvasSize(w,h);const scale=canvas.width/w;ctx.clearRect(0,0,canvas.width,canvas.height);ctx.save();ctx.scale(scale,scale);ctx.drawImage(base,0,0,w,h);const textValue=subtitleInput.value.trim();if(textValue.length>0 && state.images.length===1){const layout=computeLayoutText();let y=layout.startY;for(const line of layout.lines){drawTextLine(ctx,line,y,w,layout.base);y+=state.params.fontSize*state.params.lineHeight + state.params.bgStripPadding*2;}}else if(state.images.length>1){const layout=computeLayoutMulti();let y=layout.startY;for(let i=1;i<state.images.length;i++){const pad=state.params.bgStripPadding;const hLine=state.params.fontSize*state.params.lineHeight + pad*2;drawCroppedBottomStrip(ctx,state.images[i],0,y-pad,w,hLine);y+=state.params.fontSize*state.params.lineHeight + state.params.bgStripPadding*2;}}if(state.params.watermarkEnabled&&state.params.watermarkText){ctx.save();ctx.font=`normal ${Math.max(14,Math.floor(state.params.fontSize*0.6))}px ${state.params.fontFamily}`;ctx.fillStyle='rgba(0,0,0,0.8)';ctx.textBaseline='bottom';const text=state.params.watermarkText;const tw=ctx.measureText(text).width;ctx.fillText(text,w-state.params.marginRight-tw,h-state.params.marginBottom);} 
ctx.restore();drawSafeAreaOverlay();}

function drawSafeAreaOverlay(){overlay.innerHTML='';}

function pushHistory(){state.history.push(JSON.stringify(state.params));if(state.history.length>50)state.history.shift();state.redo=[];}

function undo(){if(state.history.length===0)return;state.redo.push(JSON.stringify(state.params));const last=state.history.pop();state.params=JSON.parse(last);applyParamsToUI();render();}

function redo(){if(state.redo.length===0)return;state.history.push(JSON.stringify(state.params));const next=state.redo.pop();state.params=JSON.parse(next);applyParamsToUI();render();}

function applyParamsToUI(){for(const k in controls){const el=controls[k];if(!el||!(el.id in state.params))continue;el.type==='checkbox'?el.checked=state.params[el.id]:el.value=state.params[el.id];}}

function collectParamsFromUI(){for(const k in controls){const el=controls[k];if(!el)continue;let v;if(el.type==='checkbox')v=el.checked;else if(el.type==='number')v=parseFloat(el.value);else if(el.type==='range')v=parseFloat(el.value);else v=el.value;const id=el.id;if(id in state.params)state.params[id]=v;}localStorage.setItem('subtitle_tool_params',JSON.stringify(state.params));}

function resetParams(){state.params={fontFamily:"'Noto Sans SC','Microsoft YaHei','PingFang SC','Arial',sans-serif",fontWeight:"bold",fontSize:40,fontColor:"#000000",textAlign:"center",maxWidthPercent:85,lineHeight:1.2,marginTop:20,marginBottom:20,marginLeft:40,marginRight:40,bgStrip:true,bgStripPadding:10,watermarkEnabled:false,watermarkText:"",previewScale:100};applyParamsToUI();render();}

function loadParams(){const saved=localStorage.getItem('subtitle_tool_params');if(saved){state.params=JSON.parse(saved);}applyParamsToUI();}

function exportImage(type){if(state.images.length===0)return;const base=state.images[0];const w=base.naturalWidth;const h=base.naturalHeight;const off=document.createElement('canvas');off.width=w;off.height=h;const c=off.getContext('2d');c.drawImage(base,0,0,w,h);const textValue=subtitleInput.value.trim();if(textValue.length>0 && state.images.length===1){const maxWidth=Math.floor(w*state.params.maxWidthPercent/100)-state.params.marginLeft-state.params.marginRight;const raw=subtitleInput.value.split(/\r?\n/).filter(x=>x.trim().length>0);const lines=wrapLines(raw,maxWidth);let y=Math.max(state.params.marginTop,h-state.params.marginBottom-(lines.length*(state.params.fontSize*state.params.lineHeight + state.params.bgStripPadding*2)));for(const line of lines){const pad=state.params.bgStripPadding;const hLine=state.params.fontSize*state.params.lineHeight + pad*2;const width=c.measureText(line).width;const dw=width+pad*2;const xBg=(w-dw)/2;drawCroppedBottomStrip(c,base,xBg,y-pad,dw,hLine);c.font=`${state.params.fontWeight} ${state.params.fontSize}px ${state.params.fontFamily}`;c.textBaseline='top';c.fillStyle=state.params.fontColor;const drawX=(w-width)/2;c.fillText(line,drawX,y);y+=state.params.fontSize*state.params.lineHeight + state.params.bgStripPadding*2;}
}else if(state.images.length>1){const count=state.images.length-1;const reserve=Math.floor(h*0.12);let y=Math.max(state.params.marginTop,h-state.params.marginBottom-reserve-(count*(state.params.fontSize*state.params.lineHeight + state.params.bgStripPadding*2)));for(let i=1;i<state.images.length;i++){const pad=state.params.bgStripPadding;const hLine=state.params.fontSize*state.params.lineHeight + pad*2;drawCroppedBottomStrip(c,state.images[i],0,y-pad,w,hLine);y+=state.params.fontSize*state.params.lineHeight + state.params.bgStripPadding*2;}}
const url=off.toDataURL(type==='jpeg'?'image/jpeg':'image/png');const a=document.createElement('a');const ext=type==='jpeg'?'jpg':'png';a.download=`subtitle_${Date.now()}.${ext}`;a.href=url;a.click();}

function onFiles(fileList){const files=Array.from(fileList).slice(0,10);state.images=[];updateEditability();let loaded=0;files.forEach((f,idx)=>{const url=URL.createObjectURL(f);const img=new Image();img.onload=function(){URL.revokeObjectURL(url);state.images[idx]=img;loaded++;updateEditability();render();};img.src=url;});}

chooseBtn.addEventListener('click',()=>fileInput.click());
fileInput.addEventListener('change',e=>{onFiles(e.target.files);});
uploadArea.addEventListener('dragover',e=>{e.preventDefault();});
uploadArea.addEventListener('drop',e=>{e.preventDefault();onFiles(e.dataTransfer.files);});
subtitleInput.addEventListener('input',()=>{render();});
subtitleInput.addEventListener('paste',(e)=>{if(!controls.autoSplit.checked)return;const text=e.clipboardData.getData('text');if(!text)return;e.preventDefault();const lines=text.split(/(?<=[。！？!?；;,，、“”"'’])\s*|[\r\n]+/).map(s=>s.trim()).filter(s=>s.length>0);const cur=subtitleInput.value.trim();subtitleInput.value=(cur?cur+'\n':'')+lines.join('\n');render();});
for(const k in controls){const el=controls[k];if(!el)continue;el.addEventListener('input',()=>{pushHistory();collectParamsFromUI();render();});}
resetParamsBtn.addEventListener('click',()=>{pushHistory();resetParams();});
// removed undo/redo buttons
downloadPNGBtn.addEventListener('click',()=>{exportImage('png');});
downloadJPEGBtn.addEventListener('click',()=>{exportImage('jpeg');});
replaceImageBtn.addEventListener('click',()=>{fileInput.click();});
previewScaleInput.addEventListener('input',()=>{state.params.previewScale=parseInt(previewScaleInput.value,10)||100;render();});
window.addEventListener('resize',()=>{render();});

function updateEditability(){const multi=state.images.length>1;subtitleInput.disabled=multi;controls.fontFamily.disabled=multi;controls.fontWeight.disabled=multi;controls.fontColor.disabled=multi;controls.watermarkEnabled.disabled=multi;controls.watermarkText.disabled=multi;controls.fontSize.disabled=false;}
window.addEventListener('load',()=>{updateEditability();});
loadParams();
render();
