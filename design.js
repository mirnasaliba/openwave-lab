'use strict';
const $=id=>document.getElementById(id);
const families=[
{id:'ellipse',name:'Solid dot / ellipse',short:'Ellipse'},
{id:'rect',name:'Rectangular pillar',short:'Rectangle'},
{id:'slit',name:'Narrow slit',short:'Slit'},
{id:'ring',name:'Hollow ring',short:'Ring'},
{id:'cross',name:'Cross / crossed bars',short:'Cross'},
{id:'pair',name:'Two-dot reference',short:'Double dot'},
{id:'quad',name:'Four-dot cluster',short:'Four dots'},
{id:'coated',name:'Coated pillar',short:'Core + rim'}
];
const materialDefaults=[
{name:'Ideal aperture',delta:0,beta:0,aperture:true},
{name:'Si-like / low loss',delta:5e-6,beta:1e-7},
{name:'Au-like / absorbing',delta:2.5e-5,beta:3e-6},
{name:'Ir-like / phase contrast',delta:3e-5,beta:4e-6},
{name:'Custom material',delta:1e-5,beta:5e-7}
];
const definitions={
experiment:[['lambda','Wavelength','nm',.13625],['distance','Distance z','mm',1000],['pitch','Pixel pitch','µm',6.5],['pixels','Pixels / axis','px',1024]],
sample:[['object','Sample width','µm',2],['height','Sample height','µm',2],['sep','Center offset','µm',6],['axial','Axial offset','mm',0],['target','Target half-period','nm',100],['threshold','Minimum SNR','',3]],
noise:[['photons','Object DC counts','ph',1e6],['background','Background','ph/px',2],['readNoise','Read noise','ph rms',1]],
constraints:[['minWidth','Min footprint width','µm',.08],['maxWidth','Max footprint width','µm',1.8],['minFeature','Min feature / gap','nm',25],['minPath','Min material path','µm',.05],['maxPath','Max material path','µm',5],['maxAbs','Max absorption','%',100]],
seedFields:[['seed','Search seed','',41]],
weights:[['wv','Visibility weight','',20],['ws','SNR weight','',30],['wr','Resolution weight','',25],['wc','Contrast weight','',15],['wa','Low absorption weight','',10]],
manual:[['mw','Width','µm',.4],['mh','Height','µm',.4],['mt','Primary path','µm',.3],['mrt','Rim path','µm',1],['mr','Shape ratio','',.25],['ma','Rotation','°',0]]
};
const objectiveWeights={balanced:[20,30,25,15,10],snr:[0,100,0,0,0],visibility:[100,0,0,0,0],resolution:[0,0,100,0,0],contrast:[0,0,0,100,0],absorption:[0,0,0,0,100]};
const presetValues={
hard:[.13625,1000,6.5,1024,2,2,6,100,.08,1.8,25,.05,5],
soft:[1.239841984,200,13.5,1024,2,2,6,150,.08,1.8,25,.05,5],
visible:[532,100,5.5,2048,40,40,120,5000,1,35,300,.1,20],
nir:[850,40,3.45,2048,50,50,140,6000,1.5,45,500,.1,30]
};
const fmt=(x,n=4)=>Number.isFinite(x)?Number(x.toPrecision(n)).toLocaleString('en-US',{maximumFractionDigits:8}):'—';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function field([id,label,unit,value]){return '<div class="field"><label for="'+id+'">'+label+'</label><div class="inputrow"><input type="number" id="'+id+'" step="any" value="'+value+'"><span class="unit">'+unit+'</span></div></div>'}
Object.entries(definitions).forEach(([id,ds])=>$(id).innerHTML=ds.map(field).join(''));
$('families').innerHTML=families.map(f=>'<label class="family"><input type="checkbox" id="family-'+f.id+'" checked><canvas id="icon-'+f.id+'" width="40" height="40" aria-hidden="true"></canvas><span>'+f.name+'</span></label>').join('');
function initMaterials(){$('materials').innerHTML=materialDefaults.map((m,i)=>'<div class="material-card"><div class="material-name"><input aria-label="Enable material '+(i+1)+'" id="usemat'+i+'" type="checkbox" '+(i===4?'':'checked')+'><input aria-label="Material '+(i+1)+' name" id="name'+i+'" type="text" value="'+m.name+'" '+(m.aperture?'readonly':'')+'></div>'+(m.aperture?'<p class="small">Unit transmission inside aperture; surrounding mask excluded.</p>':'<div class="fields">'+field(['delta'+i,'δ (index contrast)','',m.delta])+field(['beta'+i,'β (extinction)','',m.beta])+'</div>')+'</div>').join('')}
initMaterials();$('manualShape').innerHTML=families.map(f=>'<option value="'+f.id+'">'+f.name+'</option>').join('');
function setManualMaterialList(mats){let a=$('manualMaterial').value,b=$('manualRim').value;const options=mats.map(m=>'<option value="'+m.id+'">'+escapeHtml(m.name)+'</option>').join('');$('manualMaterial').innerHTML=options;$('manualRim').innerHTML=options;if(mats.some(m=>m.id===Number(a)))$('manualMaterial').value=a;if(mats.some(m=>m.id===Number(b)))$('manualRim').value=b}
const escapeHtml=str=>String(str).replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
function number(id,{zero=false,signed=false,int=false,max=1e12}={}){let raw=$(id).value,t=Number(raw);if(raw.trim()===''||!Number.isFinite(t)||Math.abs(t)>max||(!signed&&(zero?t<0:t<=0))||(int&&!Number.isInteger(t)))throw Error('Check '+id+' value.');return t}
function getMaterials(){return materialDefaults.map((m,i)=>({id:i,name:($('name'+i).value.trim()||'Material '+(i+1)).slice(0,80),aperture:!!m.aperture,delta:m.aperture?0:number('delta'+i,{zero:true,max:1}),beta:m.aperture?0:number('beta'+i,{zero:true,max:1}),enabled:$('usemat'+i).checked}))}
function config(){let p={lambda:number('lambda')*1e-9,distance:number('distance')*1e-3,pitch:number('pitch')*1e-6,pixels:number('pixels',{int:true,max:8192}),object:number('object')*1e-6,objectH:number('height')*1e-6,sep:number('sep')*1e-6,axial:number('axial',{signed:true})*1e-3,target:number('target')*1e-9,threshold:number('threshold'),photons:number('photons'),background:number('background',{zero:true}),readNoise:number('readNoise',{zero:true}),objectShape:$('objectShape').value};
if(p.pixels<16)throw Error('Use at least 16 detector pixels per axis.');
let limits={minW:number('minWidth')*1e-6,maxW:number('maxWidth')*1e-6,minF:number('minFeature')*1e-9,minT:number('minPath')*1e-6,maxT:number('maxPath')*1e-6,maxAbs:number('maxAbs',{zero:true,max:100})/100};
if(limits.minW>limits.maxW||limits.minT>limits.maxT||limits.minF>limits.maxW)throw Error('Check minimum and maximum fabrication limits.');
let weights=definitions.weights.map(d=>number(d[0],{zero:true,max:100}));if(!weights.some(x=>x>0))throw Error('At least one objective weight must be above zero.');
let mats=getMaterials(),enabled=mats.filter(m=>m.enabled),shapes=families.filter(x=>$('family-'+x.id).checked).map(x=>x.id);if(!enabled.length||!shapes.length)throw Error('Enable at least one geometry family and material.');
if(shapes.length===1&&shapes[0]==='coated'&&!enabled.some(m=>!m.aperture))throw Error('A coated pillar requires at least one non-aperture material.');
return {p,limits,weights,mats,enabled,shapes,budget:Number($('budget').value),seed:number('seed',{int:true,max:2147483647}),preferPass:$('preferPass').checked}}
function descriptor(c){
let {w,h,r,shape}=c,feature=Math.min(w,h),area=0,rim=0,d=0;
if(shape==='ellipse')area=PI*w*h/4;
else if(shape==='rect'||shape==='slit')area=w*h;
else if(shape==='ring'){rim=r*Math.min(w,h);feature=Math.min(rim,w-2*rim,h-2*rim);area=PI*(w*h-(w-2*rim)*(h-2*rim))/4}
else if(shape==='cross'){d=r*Math.min(w,h);feature=Math.min(d,(w-d)/2,(h-d)/2);area=w*d+h*d-d*d}
else if(shape==='pair'){d=r*Math.min(w/2,h);feature=Math.min(d,w-2*d);area=PI*d*d/2}
else if(shape==='quad'){d=r*Math.min(w,h)/2;feature=Math.min(d,w-2*d,h-2*d);area=PI*d*d}
else if(shape==='coated'){rim=r*Math.min(w,h);feature=Math.min(rim,w-2*rim,h-2*rim);area=w*h}
let rimArea=shape==='coated'?w*h-(w-2*rim)*(h-2*rim):0;
return {feature,area,rim,d,rimArea}}
function materialContrast(m,t,l){return m.aperture?[1,0]:contrast(t,m.delta,m.beta,l)}
function prepared(p,c){let d=descriptor(c),g=geometry({...p,shape:'rectangle',ref:c.w,refH:c.h,angle:c.angle}),C=materialContrast(c.mat,c.t,g.l),B=c.shape==='coated'?materialContrast(c.rimMat,c.rt,g.l):[0,0];
let loss=(m,t)=>m.aperture?0:-Math.expm1(-4*PI*m.beta*t/g.l);
let absorption=((d.area-d.rimArea)*loss(c.mat,c.t)+d.rimArea*loss(c.rimMat||c.mat,c.rt))/Math.max(1e-30,d.area);
return {...g,c,desc:d,C,B,absorption,ca:Math.cos(c.angle),sa:Math.sin(c.angle)}}
function referenceFourier(g,fx,fy){
const c=g.c,d=g.desc,u=fx*g.ca+fy*g.sa,v=-fx*g.sa+fy*g.ca,{w,h}=c;let F=0,G=0;
switch(c.shape){
case 'ellipse':F=ellipse(w,h,u,v);break;
case 'rect':case 'slit':F=rect(w,h,u,v);break;
case 'ring':F=ellipse(w,h,u,v)-ellipse(w-2*d.rim,h-2*d.rim,u,v);break;
case 'cross':F=rect(w,d.d,u,v)+rect(d.d,h,u,v)-rect(d.d,d.d,u,v);break;
case 'pair':F=2*ellipse(d.d,d.d,u,v)*Math.cos(PI*u*(w-d.d));break;
case 'quad':F=4*ellipse(d.d,d.d,u,v)*Math.cos(PI*u*(w-d.d))*Math.cos(PI*v*(h-d.d));break;
case 'coated':F=rect(w-2*d.rim,h-2*d.rim,u,v);G=rect(w,h,u,v)-F;break;
}
return [(F*g.C[0]+G*g.B[0])/g.area,(F*g.C[1]+G*g.B[1])/g.area]}
function evaluateField(g,fx,fy){
let O=(g.objectShape==='disk'?ellipse(g.object,g.objectH,fx,fy):rect(g.object,g.objectH,fx,fy))/g.area;
let [R,J]=referenceFourier(g,fx,fy),rm=Math.hypot(R,J),base=O*O+rm*rm,mod=2*Math.abs(O)*rm,C0=g.photons,phase=-TAU*fx*g.sep+PI*g.l*g.axial*(fx*fx+fy*fy),re=R*Math.cos(phase)-J*Math.sin(phase),im=R*Math.sin(phase)+J*Math.cos(phase);
return {rm,visibility:base>0?clamp(mod/base,0,1):0,snr:C0*mod/Math.sqrt(Math.max(1e-30,C0*base+g.background+g.readNoise**2)),mod:C0*mod,signal:C0*((O+re)**2+im**2)}}
const directions=[0,PI/4,PI/2,3*PI/4].map(a=>[Math.cos(a),Math.sin(a)]);
function constraints(g,c,limits){let fmax=(g.N-1)*g.pitch/(2*g.l*g.z),f=1/(2*g.target),errors=[];
if(c.w<limits.minW*(1-1e-10)||c.w>limits.maxW*(1+1e-10)||c.h>limits.maxW*(1+1e-10))errors.push('Footprint outside width limit');
if(g.desc.feature<limits.minF*(1-1e-10))errors.push('Feature / gap below minimum');
if(c.shape==='coated'&&(c.mat.aperture||c.rimMat.aperture))errors.push('Coated pillar requires material regions');
if(!c.mat.aperture&&(c.t<limits.minT*(1-1e-10)||c.t>limits.maxT*(1+1e-10)))errors.push('Primary path outside limits');
if(c.shape==='coated'&&(c.rt<limits.minT*(1-1e-10)||c.rt>limits.maxT*(1+1e-10)))errors.push('Rim path outside limits');
if(g.absorption>limits.maxAbs+1e-12)errors.push('Absorption above limit');
if(g.z<g.zF)errors.push('Far-field distance too short');
if(g.fringe<2)errors.push('Fringe undersampling');
if(g.sep<=g.minSep)errors.push('Cross-term overlap');
if(g.sep+(g.object+g.extentX)/2>=g.L/2||(g.objectH+g.extentY)/2>=g.L/2)errors.push('Cross-term wrap risk');
if(g.theta>=.1||Math.abs(g.axial)>=.05*g.z)errors.push('Paraxial approximation not satisfied');
if(f>fmax)errors.push('Target beyond detector bandwidth');
return {errors,fmax,f}}
function scoreOf(v,weights,g){let components=[v.visibility,v.snr/(v.snr+g.threshold),v.usable?g.target/(g.target+v.usable):0,v.mod/(v.mod+g.threshold*Math.sqrt(g.background+g.readNoise*g.readNoise+1)),1-g.absorption];return 100*components.reduce((s,x,i)=>s+weights[i]*x,0)/weights.reduce((s,x)=>s+x,0)}
function evaluateCandidate(cfg,c,samples=96,keepProfile=false){
let g=prepared(cfg.p,c),{errors,fmax,f}=constraints(g,c,cfg.limits);
if(errors.length)return {c,g,valid:false,errors};
let peak=0,curves=directions.map(([x,y])=>{let arr=[];for(let i=0;i<=samples;i++){let q=fmax*i/samples,a=evaluateField(g,q*x,q*y);peak=Math.max(peak,a.rm);arr.push({...a,q})}return arr});
let targets=directions.map(([x,y])=>evaluateField(g,f*x,f*y));targets.forEach((a,i)=>{peak=Math.max(peak,a.rm);curves[i].push({...a,q:f});curves[i].sort((a,b)=>a.q-b.q)});
let minSNR=Math.min(...targets.map(a=>a.snr)),minV=Math.min(...targets.map(a=>a.visibility)),minMod=Math.min(...targets.map(a=>a.mod));
let transfer=Math.min(...targets.map(a=>a.rm))/Math.max(1e-30,peak);
let pass=a=>a.snr>=g.threshold&&a.rm>=.1*peak,edge=curves.map(arr=>arr.filter(a=>a.q>0&&pass(a)).at(-1)?.q||0),minEdge=Math.min(...edge),usable=minEdge?1/(2*minEdge):null;
let coverage=Math.min(...curves.map(arr=>{let inTarget=arr.filter(a=>a.q>0&&a.q<=f);return inTarget.length?inTarget.filter(pass).length/inTarget.length:(minSNR>=g.threshold&&transfer>=.1?1:0)}));
let v={c,g,valid:true,errors:[],visibility:minV,snr:minSNR,mod:minMod,transfer,usable,coverage,targetPass:minSNR>=g.threshold&&transfer>=.1&&peak>0,ideal:g.res,absorption:g.absorption,curves:keepProfile?curves:null,fmax,f};
v.score=scoreOf(v,cfg.weights,g);return v}
function randomCandidate(cfg,r,index){let L=cfg.limits,shape=cfg.shapes[index%cfg.shapes.length],validMats=shape==='coated'?cfg.enabled.filter(m=>!m.aperture):cfg.enabled;if(!validMats.length)return null;
let choose=a=>a[Math.floor(r()*a.length)],log=(a,b)=>a*(b/a)**r(),w=log(L.minW,L.maxW),h=clamp(w*(.55+1.05*r()),L.minF,L.maxW),ratio=.16+.26*r();
if(shape==='ellipse')h=clamp(w*(.6+.8*r()),L.minF,L.maxW);
if(shape==='slit')h=clamp(w*(.07+.18*r()),L.minF,L.maxW);
if(shape==='pair'||shape==='quad')ratio=.43+.48*r();
if(shape==='ring'||shape==='coated')ratio=.035+.27*r();
return {id:'D'+String(index+1).padStart(4,'0'),shape,w,h,r:ratio,mat:choose(validMats),rimMat:choose(validMats),t:log(L.minT,L.maxT),rt:log(L.minT,L.maxT),angle:(r()>.25?r()*PI:0)}}
function perturb(cfg,parent,r,index){let c=parent.c,L=cfg.limits,move=(x,a,b)=>clamp(x*Math.exp((r()-.5)*.65),a,b);
return {...c,id:'R'+String(index+1).padStart(4,'0'),w:move(c.w,L.minW,L.maxW),h:move(c.h,L.minF,L.maxW),t:move(c.t,L.minT,L.maxT),rt:move(c.rt,L.minT,L.maxT),r:clamp(c.r+(r()-.5)*.15,c.shape==='pair'||c.shape==='quad'?.35:.025,c.shape==='pair'||c.shape==='quad'?.95:.45),angle:(c.angle+(r()-.5)*PI/3+PI)%PI}}
let state=null,selected=null,manualResult=null,busy=false,scatterPoints=[];
function rank(rows,cfg){return rows.slice().sort((a,b)=>(cfg.preferPass?Number(b.targetPass)-Number(a.targetPass):0)||b.score-a.score||b.snr-a.snr)}
function front(rows){let points=rows.filter(r=>r.usable),best=-Infinity;return new Set(points.slice().sort((a,b)=>a.usable-b.usable||b.snr-a.snr).filter(v=>{if(v.snr>best+1e-12){best=v.snr;return true}return false}).map(v=>v.c.id))}
function setBusy(v){busy=v;['search','refine','evaluate','addCandidate','reset'].forEach(id=>$(id).disabled=v)}
function reportError(e){$('error').textContent=e.message;$('error').hidden=false}
async function run(refine=false){if(busy)return;try{let cfg=config();$('error').hidden=true;setManualMaterialList(cfg.mats);if(refine&&!state?.rows.length)throw Error('First generate at least one valid candidate.');if(refine&&(JSON.stringify(cfg.mats)!==JSON.stringify(state.cfg.mats)||JSON.stringify(cfg.shapes)!==JSON.stringify(state.cfg.shapes)))throw Error('The enabled geometries or material settings changed. Generate a new search before local refinement.');setBusy(true);
let r=rng(cfg.seed+(refine?state.generated+487:0)),count=refine?Math.min(480,cfg.budget):cfg.budget,rows=refine?state.rows.slice():[],rejections=refine?{...state.rejections}:{},parents=refine?rank(rows,cfg).slice(0,12):[],start=refine?state.generated:0;
if(refine){rows=rows.map(v=>evaluateCandidate(cfg,v.c)).filter(v=>v.valid);parents=rank(rows,cfg).slice(0,12);if(!parents.length)throw Error('No previous design satisfies the edited constraints. Start a fresh search.')}
for(let i=0;i<count;i++){let c=refine?perturb(cfg,parents[i%parents.length],r,start+i):randomCandidate(cfg,r,i);if(c){let v=evaluateCandidate(cfg,c);if(v.valid)rows.push(v);else v.errors.forEach(e=>rejections[e]=(rejections[e]||0)+1)}else rejections['No compatible material']=(rejections['No compatible material']||0)+1;
if(i%40===0||i===count-1){$('searchStatus').textContent=(refine?'Refining':'Generating')+' '+(i+1)+' / '+count+' · '+rows.length+' valid designs';await new Promise(requestAnimationFrame)}}
state={cfg,rows:rank(rows,cfg),generated:start+count,rejections};manualResult=null;renderResults();if(state.rows.length)selectCandidate(state.rows[0],true);else clearSelection();
}catch(e){reportError(e)}finally{setBusy(false);$('refine').disabled=!state?.rows.length;$('exportAll').disabled=!state?.rows.length;$('exportOne').disabled=!selected?.valid;$('saveImage').disabled=!selected?.valid;$('addCandidate').disabled=!manualResult?.valid}}
function shapeName(c){return families.find(f=>f.id===c.shape)?.short||c.shape}
function matName(c){return c.shape==='coated'?c.mat.name+' + '+c.rimMat.name:c.mat.name}
function resultLabel(v){return v.targetPass?'Pass':'Below target'}
function metric(label,value,desc){return '<div class="metric"><label>'+label+'</label><b>'+value+'</b><small>'+desc+'</small></div>'}
function stat(label,value){return '<div class="stat"><span>'+label+'</span><b>'+value+'</b></div>'}
function renderResults(){let {rows,generated,rejections}=state,w=rows[0],passing=rows.filter(v=>v.targetPass).length;
$('searchStatus').textContent=generated.toLocaleString()+' generated · '+rows.length.toLocaleString()+' valid · '+passing+' pass target';
$('summary').innerHTML=[metric('Generated',generated.toLocaleString(),'Candidate objects'),metric('Valid',rows.length.toLocaleString(),'Fabrication & geometry checks'),metric('Target passes',passing.toLocaleString(),'4 directional tests'),metric('Best score',w?fmt(w.score,3)+'/100':'—','Weighted objective')].join('');
$('winner').hidden=false;
if(w)$('winner').innerHTML='<div class="winner-title">Leading candidate: '+escapeHtml(shapeName(w.c))+' · '+escapeHtml(matName(w.c))+'</div><div>'+fmt(w.c.w*1e6)+' × '+fmt(w.c.h*1e6)+' µm · '+fmt(w.snr)+' fringe SNR · '+fmt(w.visibility*100)+'% visibility · '+(w.usable?fmt(w.usable*1e9)+' nm usable half-period':'no passing sampled bandwidth')+'. '+(w.targetPass?'Passes target checks.':'Does not pass all target checks; adjust the experiment or search bounds.')+'</div>';
else {$('winner').textContent='No candidates satisfy all constraints. Most frequent rejection: '+(Object.entries(rejections).sort((a,b)=>b[1]-a[1])[0]?.[0]||'No compatible design')+'. Adjust the experiment or fabrication bounds and search again.'}
$('rows').innerHTML=rows.slice(0,18).map((v,i)=>'<tr data-id="'+v.c.id+'" '+(selected?.c.id===v.c.id?'class="selected"':'')+'><td class="selectcell"><button data-select="'+v.c.id+'">'+(i+1)+'. '+escapeHtml(shapeName(v.c))+' '+v.c.id+'</button></td><td>'+escapeHtml(matName(v.c))+'</td><td>'+fmt(v.c.w*1e6)+' × '+fmt(v.c.h*1e6)+'</td><td>'+(v.c.mat.aperture?'N/A':fmt(v.c.t*1e6))+'</td><td>'+fmt(100*v.visibility)+'</td><td>'+fmt(v.snr)+'</td><td>'+fmt(v.usable?v.usable*1e9:NaN)+'</td><td>'+fmt(v.absorption*100)+'</td><td>'+fmt(v.score,3)+'</td><td><span class="badge '+(v.targetPass?'':'warn')+'">'+resultLabel(v)+'</span></td></tr>').join('');drawScatter()}
function regionAt(c,x,y){const d=descriptor(c),{w,h}=c;
if(c.shape==='ellipse')return (2*x/w)**2+(2*y/h)**2<=1?1:0;
if(c.shape==='rect'||c.shape==='slit')return Math.abs(x)<=w/2&&Math.abs(y)<=h/2?1:0;
if(c.shape==='ring')return (2*x/w)**2+(2*y/h)**2<=1&& (2*x/(w-2*d.rim))**2+(2*y/(h-2*d.rim))**2>=1?1:0;
if(c.shape==='cross')return Math.abs(x)<=w/2&&Math.abs(y)<=d.d/2||Math.abs(x)<=d.d/2&&Math.abs(y)<=h/2?1:0;
if(c.shape==='pair'||c.shape==='quad'){let xs=[-(w-d.d)/2,(w-d.d)/2],ys=c.shape==='pair'?[0]:[-(h-d.d)/2,(h-d.d)/2];return xs.some(a=>ys.some(b=>Math.hypot(x-a,y-b)<=d.d/2))?1:0}
if(c.shape==='coated'){if(Math.abs(x)>w/2||Math.abs(y)>h/2)return 0;return Math.abs(x)<w/2-d.rim&&Math.abs(y)<h/2-d.rim?1:2}
return 0}
function drawMask(c,canvas,thumbnail=false){let x=canvas.getContext('2d'),W=canvas.width,H=canvas.height,margin=thumbnail?3:38,span=Math.max(c.w,c.h)*1.5,scale=(Math.min(W,H)-2*margin)/span,rad=c.angle||0,cs=Math.cos(rad),sn=Math.sin(rad),image=x.createImageData(W,H);
for(let j=0;j<H;j++)for(let i=0;i<W;i++){let u=(i-W/2)/scale,v=(j-H/2)/scale,k=regionAt(c,u*cs+v*sn,-u*sn+v*cs),color=k===1?[8,126,135]:k===2?[213,153,58]:[245,248,251],q=(j*W+i)*4;image.data[q]=color[0];image.data[q+1]=color[1];image.data[q+2]=color[2];image.data[q+3]=255}x.putImageData(image,0,0);
if(!thumbnail){x.fillStyle='#172b42';x.font='16px system-ui';x.fillText(shapeName(c)+' · '+fmt(c.angle*180/PI,3)+'°',14,23);let length=Math.max(c.w,c.h)/2,pixels=length*scale;x.strokeStyle='#172b42';x.lineWidth=2;x.beginPath();x.moveTo(20,H-24);x.lineTo(20+pixels,H-24);x.stroke();x.fillText(fmt(length*1e6)+' µm',20,H-8);x.fillStyle='#087e87';x.fillRect(W-156,H-46,13,13);x.fillStyle='#536b81';x.font='13px system-ui';x.fillText('Primary region',W-138,H-35);if(c.shape==='coated'){x.fillStyle='#d5993a';x.fillRect(W-156,H-25,13,13);x.fillStyle='#536b81';x.fillText('Rim region',W-138,H-14)}}}
for(let f of families)drawMask({shape:f.id,w:1,h:f.id==='slit'?.22:.8,r:f.id==='pair'||f.id==='quad'?.8:.16,angle:0},$('icon-'+f.id),true);
function drawScatter(){const canvas=$('pareto'),x=canvas.getContext('2d'),W=canvas.width,H=canvas.height,L=80,R=24,T=28,B=58,pw=W-L-R,ph=H-T-B;scatterPoints=[];x.clearRect(0,0,W,H);x.fillStyle='#f5f8fb';x.fillRect(0,0,W,H);x.font='15px system-ui';x.fillStyle='#536b81';x.fillText('Target fringe SNR (worst direction)',L,19);
let rows=state?.rows.filter(v=>v.usable&&Number.isFinite(v.snr))||[];if(!rows.length){x.fillText('No finite usable bandwidth in the evaluated set.',L,T+40);return}
let lo=Math.min(...rows.map(v=>v.usable*1e9)),hi=Math.max(...rows.map(v=>v.usable*1e9));if(hi<=lo)hi=lo*1.01;let max=Math.max(1,...rows.map(v=>v.snr)),logmax=Math.log1p(max),X=v=>L+Math.log(v/lo)/Math.log(hi/lo)*pw,Y=v=>T+(1-Math.log1p(v)/logmax)*ph,ids=front(rows);x.strokeStyle='#dce4eb';
for(let i=0;i<=4;i++){let yy=T+ph*i/4,val=Math.expm1(logmax*(1-i/4));x.beginPath();x.moveTo(L,yy);x.lineTo(W-R,yy);x.stroke();x.fillStyle='#536b81';x.fillText(fmt(val,3),6,yy+5);let xx=L+pw*i/4;x.fillText(fmt(lo*(hi/lo)**(i/4),3),xx-15,H-29)}x.fillText('Usable half-period (nm) · smaller is better',W/2-150,H-7)
for(let v of rows){let xx=X(v.usable*1e9),yy=Y(v.snr),a=v.absorption;x.fillStyle='rgb('+Math.round(8+190*a)+','+Math.round(126-18*a)+','+Math.round(135-79*a)+')';x.globalAlpha=.65;x.beginPath();x.arc(xx,yy,3.1,0,TAU);x.fill();x.globalAlpha=1;if(ids.has(v.c.id)||selected?.c.id===v.c.id){x.strokeStyle=selected?.c.id===v.c.id?'#10243b':'#9a6327';x.lineWidth=selected?.c.id===v.c.id?2.5:1.4;x.beginPath();x.arc(xx,yy,selected?.c.id===v.c.id?8:5,0,TAU);x.stroke()}scatterPoints.push({x:xx,y:yy,v})}}
function heatColor(t){let stops=[[0,0,4],[35,13,68],[124,31,103],[211,73,64],[248,158,45],[255,255,181]],n=clamp(t,0,1)*(stops.length-1),j=Math.min(stops.length-2,Math.floor(n)),q=n-j;return stops[j].map((a,i)=>Math.round(a+(stops[j+1][i]-a)*q))}
function drawDiffraction(g){let c=$('diffImage'),N=c.width,x=c.getContext('2d'),values=new Float64Array(N*N),max=0;let fmax=(g.N-1)*g.pitch/(2*g.l*g.z);
for(let j=0;j<N;j++)for(let i=0;i<N;i++){let a=evaluateField(g,(i/(N-1)*2-1)*fmax,(1-j/(N-1)*2)*fmax),k=i+j*N;values[k]=a.signal;max=Math.max(max,a.signal)}let d=x.createImageData(N,N),den=Math.max(1e-30,Math.log1p(max));
for(let i=0;i<values.length;i++){let rgb=heatColor(Math.log1p(values[i])/den);d.data[4*i]=rgb[0];d.data[4*i+1]=rgb[1];d.data[4*i+2]=rgb[2];d.data[4*i+3]=255}x.putImageData(d,0,0)}
function drawResponse(v){let c=$('responsePlot'),x=c.getContext('2d'),W=c.width,H=c.height,L=65,R=18,T=28,B=50,pw=W-L-R,ph=H-T-B,colors=['#087e87','#d69435','#5279ad','#9763ad'];let curves=v.curves||[],max=Math.max(v.g.threshold,1,...curves.flatMap(a=>a.map(b=>b.snr))),top=Math.log1p(max),X=q=>L+q/v.fmax*pw,Y=y=>T+(1-Math.log1p(y)/top)*ph;
x.clearRect(0,0,W,H);x.fillStyle='#f5f8fb';x.fillRect(0,0,W,H);x.font='14px system-ui';x.fillStyle='#536b81';x.fillText('Fringe SNR · log(1 + SNR) display',L,17);x.strokeStyle='#dce4eb';for(let i=0;i<=4;i++){let yy=T+ph*i/4;x.beginPath();x.moveTo(L,yy);x.lineTo(W-R,yy);x.stroke();x.fillText(fmt(Math.expm1(top*(1-i/4)),3),4,yy+5);x.fillText(fmt(v.fmax*i/4/1e6,3),L+pw*i/4-12,H-25)}x.fillText('Spatial frequency (cycles/µm)',W/2-95,H-5);x.setLineDash([5,4]);x.strokeStyle='#bd8450';x.beginPath();x.moveTo(L,Y(v.g.threshold));x.lineTo(W-R,Y(v.g.threshold));x.stroke();x.strokeStyle='#536b81';x.beginPath();x.moveTo(X(v.f),T);x.lineTo(X(v.f),T+ph);x.stroke();x.setLineDash([]);
curves.forEach((a,i)=>{x.strokeStyle=colors[i];x.lineWidth=1.8;x.beginPath();a.forEach((v,j)=>{j?x.lineTo(X(v.q),Y(v.snr)):x.moveTo(X(v.q),Y(v.snr))});x.stroke()});$('responseLegend').innerHTML=colors.map((c,i)=>'<span><i class="swatch" style="background:'+c+'"></i>'+i*45+'°</span>').join('')+'<span>Dashed: target / minimum SNR</span>'}
function ratioHint(){let k=$('manualShape').value;$('ratioHelp').textContent=k==='ring'||k==='coated'?'Ratio = rim width / smaller footprint dimension (must be below 0.5).':k==='cross'?'Ratio = bar width / smaller footprint dimension.':k==='pair'?'Ratio = dot diameter / min(width/2, height).':k==='quad'?'Ratio = dot diameter / (smaller footprint dimension/2).':'Shape ratio is not used for solid ellipse, rectangle, or slit.';}
function loadManual(c){$('manualShape').value=c.shape;$('manualMaterial').value=c.mat.id;$('manualRim').value=c.rimMat?.id??c.mat.id;$('mw').value=Number((c.w*1e6).toPrecision(8));$('mh').value=Number((c.h*1e6).toPrecision(8));$('mt').value=Number((c.t*1e6).toPrecision(8));$('mrt').value=Number((c.rt*1e6).toPrecision(8));$('mr').value=Number(c.r.toPrecision(8));$('ma').value=Number((c.angle*180/PI).toPrecision(8));ratioHint()}
function selectCandidate(v,edit=false){let cfg=state?.cfg||config();let full=evaluateCandidate(cfg,v.c,180,true);if(!full.valid){$('manualStatus').textContent=full.errors.join(' · ');return}selected={...v,curves:full.curves,fmax:full.fmax,f:full.f};$('selectedTitle').textContent=v.c.id+' · '+shapeName(v.c)+' · '+matName(v.c);drawMask(v.c,$('shapeImage'));drawDiffraction(v.g);drawResponse(selected);
let d=v.g.desc;$('selectedStats').innerHTML=[stat('Target fringe visibility',fmt(v.visibility*100)+'%'),stat('Target SNR',fmt(v.snr)),stat('Modulation',fmt(v.mod)+' counts'),stat('Usable half-period',v.usable?fmt(v.usable*1e9)+' nm':'Not detected'),stat('Detector ideal half-period',fmt(v.ideal*1e9)+' nm'),stat('Modeled absorption',fmt(v.absorption*100)+'%'),stat('Minimum feature',fmt(d.feature*1e9)+' nm'),stat('Primary phase shift',v.c.mat.aperture?'N/A':fmt(-TAU*v.c.mat.delta*v.c.t/v.g.l)+' rad'),stat('Passing samples to target',fmt(v.coverage*100)+'%'),stat('Primary path',v.c.mat.aperture?'N/A':fmt(v.c.t*1e6)+' µm'),stat('Rim / bar / dot size',d.rim?fmt(d.rim*1e9)+' nm':d.d?fmt(d.d*1e9)+' nm':'N/A'),stat('Rim material path',v.c.shape==='coated'?fmt(v.c.rt*1e6)+' µm':'N/A'),stat('Reference footprint area',fmt(d.area*1e12)+' µm²'),stat('Target result',resultLabel(v))].join('');
document.querySelectorAll('#rows tr').forEach(tr=>tr.classList.toggle('selected',tr.dataset.id===v.c.id));drawScatter();if(edit){loadManual(v.c);manualResult=null;$('manualStatus').textContent='Loaded '+v.c.id+' for editing.';$('addCandidate').disabled=true} $('exportOne').disabled=false;$('saveImage').disabled=false}
function clearSelection(){selected=null;$('selectedTitle').textContent='No valid designs. Adjust search parameters.';$('selectedStats').innerHTML='';for(let id of ['shapeImage','diffImage','responsePlot']){let c=$(id);c.getContext('2d').clearRect(0,0,c.width,c.height)}}
function manualCandidate(cfg){let shape=$('manualShape').value,mat=cfg.mats.find(m=>m.id===Number($('manualMaterial').value)),rimMat=cfg.mats.find(m=>m.id===Number($('manualRim').value));let r=number('mr',{max:.99});if((shape==='ring'||shape==='coated')&&r>=.5)throw Error('Ring/core-rim ratio must be below 0.5.');return {id:'C'+Date.now().toString().slice(-7),shape,mat,rimMat,w:number('mw')*1e-6,h:number('mh')*1e-6,t:number('mt')*1e-6,rt:number('mrt')*1e-6,r,angle:number('ma',{signed:true})*PI/180}}
function evaluateManual(){try{let cfg=config(),c=manualCandidate(cfg),v=evaluateCandidate(cfg,c);$('error').hidden=true;if(!v.valid){$('manualStatus').textContent='Outside search constraints: '+v.errors.join(' · ');manualResult=null;$('addCandidate').disabled=true;return}
manualResult=v;if(!state)state={cfg,rows:[],generated:0,rejections:{}};else if(JSON.stringify(cfg.p)!==JSON.stringify(state.cfg.p)||JSON.stringify(cfg.limits)!==JSON.stringify(state.cfg.limits)||JSON.stringify(cfg.weights)!==JSON.stringify(state.cfg.weights)){state={cfg,rows:[],generated:0,rejections:{}};renderResults()}
selectCandidate(v,false);$('manualStatus').textContent='Evaluated custom design · score '+fmt(v.score,3)+' / 100 · '+resultLabel(v);$('addCandidate').disabled=false}catch(e){$('manualStatus').textContent=e.message;manualResult=null;$('addCandidate').disabled=true}}
function addCandidate(){if(!manualResult?.valid)return;state.rows=rank([...state.rows,manualResult],state.cfg);state.generated++;renderResults();selectCandidate(manualResult,false);$('manualStatus').textContent='Custom design added to results.';manualResult=null;$('addCandidate').disabled=true;$('exportAll').disabled=false}
function saveBlob(blob,name){let u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function csvCell(s){let t=String(s??'');if(typeof s==='string'&&/^[=+@-]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"'}
function exportRows(){if(!state?.rows.length)return;let lines=[['Parameter','Value (SI unless noted)'],...Object.entries(state.cfg.p),['Search seed',state.cfg.seed],['Candidate count',state.generated],[],['ID','Geometry','Primary material','Rim material','Width µm','Height µm','Primary path µm','Rim path µm','Shape ratio','Rotation deg','Primary δ','Primary β','Rim δ','Rim β','Minimum feature nm','Visibility %','Fringe SNR','Modulation counts','Usable half-period nm','Ideal half-period nm','Absorption %','Coverage %','Score','Target passes'],...state.rows.map(v=>[v.c.id,v.c.shape,v.c.mat.name,v.c.rimMat?.name,v.c.w*1e6,v.c.h*1e6,v.c.t*1e6,v.c.rt*1e6,v.c.r,v.c.angle*180/PI,v.c.mat.delta,v.c.mat.beta,v.c.rimMat?.delta,v.c.rimMat?.beta,v.g.desc.feature*1e9,v.visibility*100,v.snr,v.mod,v.usable?v.usable*1e9:null,v.ideal*1e9,v.absorption*100,v.coverage*100,v.score,v.targetPass])];saveBlob(new Blob([lines.map(a=>a.map(csvCell).join(',')).join('\n')],{type:'text/csv'}),'openwave-reference-candidates.csv')}
function exportSelected(){if(!selected?.valid)return;let v=selected,d={model:'Projected scalar Fraunhofer reference design; synthetic, not validated',experiment:state.cfg.p,geometry:v.c,metrics:{visibility:v.visibility,snr:v.snr,modulation:v.mod,usable_half_period_m:v.usable,ideal_half_period_m:v.ideal,absorption_fraction:v.absorption,coverage:v.coverage,score:v.score,targetPass:v.targetPass},minimum_feature_m:v.g.desc.feature};saveBlob(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}),'openwave-reference-'+v.c.id+'.json')}
function loadPreset(k){let a=presetValues[k];if(!a)return;['lambda','distance','pitch','pixels','object','height','sep','target','minWidth','maxWidth','minFeature','minPath','maxPath'].forEach((id,i)=>$(id).value=a[i]);$('axial').value=0}
$('preset').onchange=()=>loadPreset($('preset').value);$('objective').onchange=()=>{let a=objectiveWeights[$('objective').value];if(a)definitions.weights.forEach((d,i)=>$(d[0]).value=a[i])};$('weights').oninput=()=>$('objective').value='custom';$('rows').onclick=e=>{let id=e.target.dataset.select;if(id)selectCandidate(state.rows.find(v=>v.c.id===id),true)};$('pareto').onclick=e=>{let rect=e.target.getBoundingClientRect(),x=(e.clientX-rect.left)*e.target.width/rect.width,y=(e.clientY-rect.top)*e.target.height/rect.height;let near=scatterPoints.reduce((a,b)=>!a||Math.hypot(b.x-x,b.y-y)<Math.hypot(a.x-x,a.y-y)?b:a,null);if(near&&Math.hypot(near.x-x,near.y-y)<20)selectCandidate(near.v,true)};
$('manualShape').onchange=ratioHint;ratioHint();$('search').onclick=()=>run(false);$('refine').onclick=()=>run(true);$('evaluate').onclick=evaluateManual;$('addCandidate').onclick=addCandidate;$('exportAll').onclick=exportRows;$('exportOne').onclick=exportSelected;$('saveImage').onclick=()=>{if(selected)$('shapeImage').toBlob(b=>saveBlob(b,'openwave-geometry-'+selected.c.id+'.png'))};$('materials').onchange=()=>{try{setManualMaterialList(getMaterials())}catch{}};
$('reset').onclick=()=>{Object.values(definitions).flat().forEach(d=>$(d[0]).value=d[3]);$('preset').value='hard';$('objectShape').value='disk';$('budget').value='720';$('objective').value='balanced';$('preferPass').checked=true;families.forEach(f=>$('family-'+f.id).checked=true);initMaterials();state=null;run(false)};
setManualMaterialList(getMaterials());$('addCandidate').disabled=true;$('exportOne').disabled=true;$('saveImage').disabled=true;$('exportAll').disabled=true;run(false);
