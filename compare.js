'use strict';
const $=id=>document.getElementById(id);
const colors=['#087e87','#d69435','#5279ad','#9763ad','#bb5c56','#376b49'];
const methods=[
{id:'pinhole',name:'Pinhole',ref:.15,h:.15},
{id:'slit',name:'Slit',ref:.15,h:1.5},
{id:'rectangle',name:'Rectangle',ref:.8,h:.5},
{id:'other',name:'Ellipse',ref:.8,h:.6},
{id:'gold',name:'Gold dot',ref:.4,h:.4,t:.3,d:.000025,b:.000003},
{id:'pillar',name:'Phase pillar + rim',ref:1,h:1,t:4,d:.000005,b:.0000001,rim:true}
];
const defs={common:[['lambda','Wavelength','nm',.13625],['z','Distance','mm',1000],['pitch','Pixel pitch','µm',6.5],['N','Pixels / axis','px',1024]],target:[['D','Object width','µm',2],['H','Object height','µm',2],['s','Lateral separation','µm',6],['axial','Axial separation','mm',0],['goal','Target half-period','nm',100],['threshold','SNR threshold','',3]],noise:[['photons','Object DC counts','ph',1e5],['background','Background','ph/px',2],['readNoise','Read noise','ph rms',1]],sweep:[['waveMin','Min wavelength','nm',.08],['waveMax','Max wavelength','nm',1000],['sizeMin','Min object width','µm',.1],['sizeMax','Max object width','µm',1000]]};
function field([id,label,unit,value]){return '<div class="field"><label for="'+id+'">'+label+'</label><div class="inputrow"><input type="number" id="'+id+'" step="any" value="'+value+'"><span class="unit">'+unit+'</span></div></div>'}
Object.entries(defs).forEach(([id,ds])=>$(id).innerHTML=ds.map(field).join(''));$('featureWrap').innerHTML=field(['features','Features across width','',20]);
function buildMethods(){ $('methods').innerHTML=methods.map((m,i)=>{
const ds=[[m.id+'w','Width / diameter','µm',m.ref],...(m.id==='pinhole'||m.id==='gold'?[]:[[m.id+'h','Height','µm',m.h],[m.id+'a','Rotation','°',0]])];
if(m.t)ds.push([m.id+'t','Path length','µm',m.t],[m.id+'d','δ','',m.d],[m.id+'b','β','',m.b]);
if(m.rim)ds.push(['rimW','Rim width','nm',25],['rimT','Rim path','µm',4],['rimD','Rim δ','',.000025],['rimB','Rim β','',.000003]);
return '<div class="method-card enabled" id="card'+m.id+'"><label class="checkbox"><input type="checkbox" class="enabledMethod" id="use'+m.id+'" checked><span class="swatch" style="background:'+colors[i]+'"></span>'+m.name+'</label><div class="fields">'+ds.map(field).join('')+'</div></div>'}).join('')}
buildMethods();
const nr=(x,d=4)=>Number.isFinite(x)?Number(x.toPrecision(d)).toLocaleString('en-US',{maximumFractionDigits:8}):'—';
const val=(id,zero=false,signed=false)=>{let t=$(id).value,n=Number(t);if(t.trim()===''||!Number.isFinite(n)||Math.abs(n)>1e12||(!signed&&(zero?n<0:n<=0)))throw Error('Check the value of '+$(id).parentElement.previousElementSibling.textContent+'.');return n};
function getConfig(){
let p={lambda:val('lambda')*1e-9,distance:val('z')*1e-3,pitch:val('pitch')*1e-6,pixels:val('N'),object:val('D')*1e-6,objectH:val('H')*1e-6,sep:val('s')*1e-6,axial:val('axial',true,true)*1e-3,objectShape:$('objectShape').value,threshold:val('threshold'),photons:val('photons'),background:val('background',true),readNoise:val('readNoise',true),target:val('goal')*1e-9,relative:$('relative').checked,features:val('features'),scaleRef:$('scaleRef').checked,scaleSep:$('scaleSep').checked};
if(!Number.isInteger(p.pixels)||p.pixels<16||p.pixels>8192)throw Error('Detector size must be an integer from 16 to 8192.');
let selected=methods.filter(m=>$('use'+m.id).checked).map(m=>{let ref=val(m.id+'w')*1e-6,h=$(m.id+'h')?val(m.id+'h')*1e-6:ref,a=$(m.id+'a')?val(m.id+'a',true,true)*PI/180:0,q={...m,shape:m.id,ref,refH:h,angle:a,otherShape:'ellipse',coating:!!m.rim};
if(m.t)Object.assign(q,{thickness:val(m.id+'t')*1e-6,delta:val(m.id+'d',true),beta:val(m.id+'b',true)});
if(m.rim){Object.assign(q,{rimWidth:val('rimW')*1e-9,rimPath:val('rimT')*1e-6,rimDelta:val('rimD',true),rimBeta:val('rimB',true)});if(q.rimWidth>=Math.min(ref,h)/2)throw Error('Pillar rim must be thinner than half its smallest lateral dimension.')}
return q});
if(selected.length<2)throw Error('Select at least two reference methods.');
let ranges=[val('waveMin')*1e-9,val('waveMax')*1e-9,val('sizeMin')*1e-6,val('sizeMax')*1e-6];if(ranges[0]>=ranges[1]||ranges[2]>=ranges[3])throw Error('Each sweep minimum must be smaller than its maximum.');
return {p,selected,ranges}}
function absorption(p){if(p.shape!=='gold'&&p.shape!=='pillar')return null;let k=TAU/p.l,core=-Math.expm1(-2*k*p.beta*p.thickness);if(p.coating){let frac=1-(p.ref-2*p.rimWidth)*(p.refH-2*p.rimWidth)/(p.ref*p.refH),rim=-Math.expm1(-2*k*p.rimBeta*p.rimPath);return 100*((1-frac)*core+frac*rim)}return 100*core}
function variant(shared,m,l=shared.lambda,D=shared.object){const ratio=D/shared.object,scale=shared.scaleRef?ratio:1;return geometry({...shared,...m,lambda:l,object:D,objectH:shared.objectH*ratio,sep:shared.sep*(shared.scaleSep?ratio:1),ref:m.ref*scale,refH:m.refH*scale,rimWidth:m.rimWidth?m.rimWidth*scale:undefined,target:shared.relative?D/shared.features:shared.target})}
function analysis(p,samples=180,full=true){
let fmax=((p.N-1)/2)*p.pitch/(p.l*p.z),f=1/(2*p.target),a=fields(p,f,0),b=fields(p,0,f),dc=fields(p,0,0),within=f<=fmax;
let eligible=p.z>=p.zF&&p.fringe>=2&&p.sep>p.minSep&&p.sep+(p.object+p.extentX)/2<p.L/2&&(p.objectH+p.extentY)/2<p.L/2&&p.theta<.1&&Math.abs(p.axial)<.05*p.z;
let peak=dc.rm,ax=[],ay=[];
if(full||within){let n=full?samples:40;
for(let j=0;j<=n;j++){let q=fmax*j/n,x=fields(p,q,0),y=fields(p,0,q);peak=Math.max(peak,x.rm,y.rm);if(full){ax.push([q,x]);ay.push([q,y])}}}
let norm=Math.max(1e-30,peak);
function edge(arr){let pass=arr.filter(([q,x])=>q>0&&x.snr>=p.threshold&&x.rm>=.1*norm);return pass.at(-1)?.[0]||0}
let ux=full?edge(ax):0,uy=full?edge(ay):0,usable=ux&&uy?1/(2*Math.min(ux,uy))*1e9:null;
let targetPass=within&&eligible&&Math.min(a.snr,b.snr)>=p.threshold&&Math.min(a.rm,b.rm)>=.1*norm;
return {name:p.name,id:p.id,visibility:within?100*Math.min(a.visibility,b.visibility):null,snr:within?Math.min(a.snr,b.snr):null,mod:within?Math.min(a.base*a.visibility,b.base*b.visibility):null,ideal:p.res*1e9,usable,absorption:absorption(p),eligible,within,targetPass,transfer:within?Math.min(a.rm,b.rm)/norm:null}}
const metricNames={visibility:'Visibility (%)',snr:'Fringe SNR',mod:'Modulation (counts)',ideal:'Detector half-period (nm)',usable:'Usable half-period (nm)',absorption:'Material absorption (%)'};
const lower=new Set(['ideal','usable','absorption']);
function rank(rows,k){let valid=rows.filter(r=>r.eligible&&(r.within||k==='absorption'||k==='ideal'||k==='usable')&&Number.isFinite(r[k]));if(!valid.length)return [];let v=(lower.has(k)?Math.min:Math.max)(...valid.map(r=>r[k]));return valid.filter(r=>Math.abs(r[k]-v)<=1e-9*Math.max(1,Math.abs(v)))}
function status(r){return r.targetPass?'Pass':!r.eligible?'Geometry fails':!r.within?'Out of band':'Below threshold'}
let state=null;
function calculate(){try{const c=getConfig();let rows=c.selected.map(m=>analysis(variant(c.p,m),Math.min(512,c.p.pixels/2),true));state={...c,rows};$('error').hidden=true;$('exportCompare').disabled=false;document.querySelector('.results').style.opacity='1';render()}catch(e){$('error').textContent=e.message;$('error').hidden=false;document.querySelector('.results').style.opacity='.45';$('exportCompare').disabled=true;state=null}}
function render(){const {p,rows,selected,ranges}=state;let base=variant(p,selected[0]);$('comparisonContext').textContent='λ = '+nr(p.lambda*1e9)+' nm · Object width '+nr(p.object*1e6)+' µm · Target half-period '+nr(base.target*1e9)+' nm · '+nr(p.photons)+' object DC counts';
let keys=['visibility','snr','mod','ideal','usable','absorption'];$('leaders').innerHTML=keys.map(k=>{let l=rank(rows,k);return '<div class="leader"><span>'+metricNames[k]+(k==='absorption'?' · lowest':'')+'</span><b>'+ (l.length?(l.length===rows.length?'Tie · all '+l.length+' methods':l.map(x=>x.name).join(' / ')):'No valid result')+'</b><strong>'+(l.length?nr(l[0][k]):'—')+'</strong></div>'}).join('');
$('compareRows').innerHTML=rows.map(r=>'<tr><td><span class="swatch" style="background:'+colors[methods.findIndex(m=>m.id===r.id)]+'"></span> '+r.name+'</td>'+keys.map(k=>'<td class="'+(rank(rows,k).includes(r)?'best':'')+'">'+(k==='absorption'&&r[k]===null?'N/A':nr(r[k]))+'</td>').join('')+'<td><span class="badge '+(r.targetPass?'':'warn')+'">'+status(r)+'</span></td></tr>').join('');
let legends=selected.map(m=>'<span><i class="swatch" style="background:'+colors[methods.findIndex(x=>x.id===m.id)]+'"></i>'+m.name+'</span>').join('');$('legend').innerHTML=legends;$('mapLegend').innerHTML=legends+'<span><i class="swatch" style="background:#dce4eb"></i>None passes</span>';
renderSweeps();drawMap()}
function logspace(a,b,n){return Array.from({length:n},(_,i)=>a*(b/a)**(i/(n-1)))}
function renderSweeps(){if(!state)return;const {p,selected,ranges}=state,k=$('metric').value;let wave=logspace(ranges[0],ranges[1],33),size=logspace(ranges[2],ranges[3],33);
function series(values,isWave){return selected.map(m=>({name:m.name,color:colors[methods.findIndex(x=>x.id===m.id)],data:values.map(v=>{let a=analysis(variant(p,m,isWave?v:p.lambda,isWave?p.object:v),160,k==='usable');return [v*(isWave?1e9:1e6),a.eligible?a[k]:null]})}))}
plot('wavePlot',series(wave,true),'Wavelength (nm)',metricNames[k],(k==='visibility'||k==='absorption')?100:null);plot('sizePlot',series(size,false),'Object width (µm)',metricNames[k],(k==='visibility'||k==='absorption')?100:null)}
function plot(id,series,xlabel,ylabel,maxFixed){const c=$(id),ctx=c.getContext('2d'),W=c.width,H=c.height,L=70,R=22,T=36,B=52,pw=W-L-R,ph=H-T-B;
const a=series[0].data[0][0],b=series[0].data.at(-1)[0],max=maxFixed??Math.max(1e-20,...series.flatMap(s=>s.data.map(v=>v[1]||0))),logY=!maxFixed,top=logY?Math.log10(1+max):max;
const X=t=>L+Math.log(t/a)/Math.log(b/a)*pw,Y=t=>T+(1-(logY?Math.log10(1+t):t)/top)*ph;
ctx.clearRect(0,0,W,H);ctx.fillStyle='#f5f8fb';ctx.fillRect(0,0,W,H);ctx.strokeStyle='#dce4eb';ctx.fillStyle='#536b81';ctx.font='14px system-ui';ctx.fillText(ylabel,L,20);
for(let i=0;i<=4;i++){let yy=T+ph*i/4,raw=top*(1-i/4);ctx.beginPath();ctx.moveTo(L,yy);ctx.lineTo(W-R,yy);ctx.stroke();ctx.fillText(nr(logY?10**raw-1:raw,3),4,yy+5);let xx=L+pw*i/4;ctx.fillText(nr(a*(b/a)**(i/4),3),xx-17,H-26)}
ctx.fillText(xlabel,W/2-80,H-5);
for(let s of series){ctx.strokeStyle=s.color;ctx.lineWidth=2.2;ctx.beginPath();let pen=false;for(let [x,y] of s.data){if(!Number.isFinite(y)){pen=false;continue}if(pen)ctx.lineTo(X(x),Y(y));else{ctx.moveTo(X(x),Y(y));pen=true}}ctx.stroke();ctx.fillStyle=s.color;for(let [xx,yy] of s.data)if(Number.isFinite(yy)){ctx.beginPath();ctx.arc(X(xx),Y(yy),2.1,0,TAU);ctx.fill()}}}
function drawMap(){const {p,selected,ranges}=state,c=$('map'),x=c.getContext('2d'),W=c.width,H=c.height,L=82,R=22,T=26,B=54,pw=W-L-R,ph=H-T-B,N=18,wx=pw/N,hy=ph/N;let wavelengths=logspace(ranges[0],ranges[1],N+1),sizes=logspace(ranges[2],ranges[3],N+1);
x.clearRect(0,0,W,H);x.fillStyle='#f5f8fb';x.fillRect(0,0,W,H);
for(let j=0;j<N;j++)for(let i=0;i<N;i++){let l=Math.sqrt(wavelengths[i]*wavelengths[i+1]),D=Math.sqrt(sizes[j]*sizes[j+1]),pass=selected.map(m=>analysis(variant(p,m,l,D),40,false)).filter(r=>r.targetPass).sort((a,b)=>b.snr-a.snr);x.fillStyle=pass.length?colors[methods.findIndex(m=>m.id===pass[0].id)]:'#dce4eb';x.fillRect(L+i*wx,T+(N-1-j)*hy,wx-.9,hy-.9)}
x.fillStyle='#536b81';x.font='15px system-ui';x.fillText('Object size (µm)',L,17);for(let i=0;i<=4;i++){let xx=L+pw*i/4,yy=T+ph*(1-i/4);x.fillText(nr(ranges[0]*1e9*(ranges[1]/ranges[0])**(i/4),3),xx-15,H-28);x.fillText(nr(ranges[2]*1e6*(ranges[3]/ranges[2])**(i/4),3),8,yy+5)}x.fillText('Wavelength (nm)',W/2-60,H-6)}
function exportCSV(){if(!state)return;const {p,rows,selected,ranges}=state;let lines=[['Parameter','Value (SI when applicable)'],...Object.entries(p),[],['Reference','Visibility percent','Fringe SNR','Modulation counts','Ideal half-period nm','Usable half-period nm','Material absorption percent','Target status'],...rows.map(r=>[r.name,r.visibility,r.snr,r.mod,r.ideal,r.usable,r.absorption,status(r)]),[],['Sweep','Reference','Wavelength nm','Object width um','Visibility percent','Fringe SNR','Modulation counts','Ideal half-period nm','Usable half-period nm','Absorption percent','Target status']];
for(let dimension of ['wavelength','size'])for(let m of selected){let values=dimension==='wavelength'?logspace(ranges[0],ranges[1],33):logspace(ranges[2],ranges[3],33);for(let v of values){let l=dimension==='wavelength'?v:p.lambda,D=dimension==='size'?v:p.object,r=analysis(variant(p,m,l,D),160,true);lines.push([dimension,m.name,l*1e9,D*1e6,r.visibility,r.snr,r.mod,r.ideal,r.usable,r.absorption,status(r)])}}
let url=URL.createObjectURL(new Blob([lines.map(r=>r.join(',')).join('\n')],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='openwave-method-comparison.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('preset').onchange=()=>{if($('preset').value!=='custom')$('lambda').value=$('preset').value;calculate()};$('lambda').oninput=()=>$('preset').value='custom';$('relative').onchange=()=>{$('featureWrap').hidden=!$('relative').checked;calculate()};$('selectAll').onclick=()=>{document.querySelectorAll('.enabledMethod').forEach(e=>{e.checked=true;$('card'+e.id.slice(3)).classList.add('enabled')});calculate()};$('methods').onchange=e=>{if(e.target.classList.contains('enabledMethod')){$('card'+e.target.id.slice(3)).classList.toggle('enabled',e.target.checked);calculate()}};$('metric').onchange=renderSweeps;$('runCompare').onclick=calculate;$('reset').onclick=()=>{Object.values(defs).flat().forEach(d=>$(d[0]).value=d[3]);$('preset').value='.13625';$('relative').checked=false;$('featureWrap').hidden=true;$('features').value=20;$('scaleSep').checked=true;$('scaleRef').checked=false;buildMethods();calculate()};$('exportCompare').onclick=exportCSV;calculate();
