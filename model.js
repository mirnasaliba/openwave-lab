'use strict';
const PI=Math.PI, TAU=2*PI;
const sinc=x=>Math.abs(x)<1e-8?1:Math.sin(x)/x;
// Rational Bessel J1 approximations and asymptote, evaluated only for nonnegative radius.
function j1(x){if(x<8){let y=x*x;return x*(72362614232+y*(-7895059235+y*(242396853.1+y*(-2972611.439+y*(15704.48260+y*(-30.16036606))))))/(144725228442+y*(2300535178+y*(18583304.74+y*(99447.43394+y*(376.9991397+y)))))}let z=8/x,y=z*z,xx=x-2.356194491,a=1+y*(.00183105+y*(-.00003516396496+y*(.000002457520174+y*(-.000000240337019)))),b=.04687499995+y*(-.0002002690873+y*(.000008449199096+y*(-.00000088228987+y*.000000105787412)));return Math.sqrt(.636619772/x)*(Math.cos(xx)*a-z*Math.sin(xx)*b)}
const jinc=x=>Math.abs(x)<1e-5?1-x*x/8:2*j1(Math.abs(x))/Math.abs(x);
function rect(w,h,fx,fy){return w*h*sinc(PI*w*fx)*sinc(PI*h*fy)}
function ellipse(w,h,fx,fy){return PI*w*h/4*jinc(PI*Math.hypot(w*fx,h*fy))}
function contrast(t,d,b,l){let k=TAU/l,A=Math.exp(-k*b*t),ph=-k*d*t;return [A*Math.cos(ph)-1,A*Math.sin(ph)]}
function geometry(p){let l=p.lambda,z=p.distance,N=p.pixels,pitch=p.pitch,W=N*pitch,theta=Math.atan(W/(2*z)),dx=l*z/W,L=l*z/pitch,P=l*z/p.sep;
let extentX=p.shape==='pinhole'||p.shape==='gold'?p.ref:Math.abs(Math.cos(p.angle))*p.ref+Math.abs(Math.sin(p.angle))*p.refH;
let extentY=p.shape==='pinhole'||p.shape==='gold'?p.ref:Math.abs(Math.sin(p.angle))*p.ref+Math.abs(Math.cos(p.angle))*p.refH;
let A=Math.hypot(p.sep+(p.object+extentX)/2,(p.objectH+extentY)/2),zF=2*A*A/l;
let area=p.objectShape==='disk'?PI*p.object*p.objectH/4:p.object*p.objectH;
return {...p,l,z,N,pitch,W,theta,dx,L,P,zF,A,extentX,extentY,area,res:l/(2*Math.sin(theta)),fringe:P/pitch,minSep:p.object+(p.object+extentX)/2,phase:TAU*(p.delta||0)*(p.thickness||0)/l}}
function fields(p,fx,fy){let O=(p.objectShape==='disk'?ellipse(p.object,p.objectH,fx,fy):rect(p.object,p.objectH,fx,fy))/p.area;
let c=Math.cos(p.angle),s=Math.sin(p.angle),u=fx*c+fy*s,v=-fx*s+fy*c,R=0,J=0,w=p.ref,h=p.refH;
if(p.shape==='pinhole')R=ellipse(w,w,u,v);
else if(p.shape==='gold'){let F=ellipse(w,w,u,v),C=contrast(p.thickness,p.delta,p.beta,p.l);R=F*C[0];J=F*C[1]}
else if(p.shape==='pillar'){let C=contrast(p.thickness,p.delta,p.beta,p.l),F=rect(w,h,u,v);if(p.coating){let inner=rect(w-2*p.rimWidth,h-2*p.rimWidth,u,v),rim=F-inner,B=contrast(p.rimPath,p.rimDelta,p.rimBeta,p.l);R=inner*C[0]+rim*B[0];J=inner*C[1]+rim*B[1]}else{R=F*C[0];J=F*C[1]}}
else if(p.shape==='other'){R=p.otherShape==='cross'?rect(w,h/3,u,v)+rect(w/3,h,u,v)-rect(w/3,h/3,u,v):ellipse(w,h,u,v)}
else R=rect(w,h,u,v);
R/=p.area;J/=p.area;let phase=-TAU*fx*p.sep+PI*p.l*p.axial*(fx*fx+fy*fy),re=R*Math.cos(phase)-J*Math.sin(phase),im=R*Math.sin(phase)+J*Math.cos(phase),rm=Math.hypot(R,J),base=O*O+rm*rm,mod=2*Math.abs(O)*rm;
return {O,rm,signal:p.photons*((O+re)**2+im**2),base:p.photons*base,visibility:base>0?mod/base:0,snr:p.photons*mod/Math.sqrt(Math.max(1e-30,p.photons*base+p.background+p.readNoise**2))}}
function rng(seed=1234567){return ()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return ((seed>>>0)+.5)/4294967296}}
function gauss(r){return Math.sqrt(-2*Math.log(r()))*Math.cos(TAU*r())}
function poisson(mean,r){if(mean>=40)return Math.max(0,Math.round(mean+Math.sqrt(mean)*gauss(r)));let stop=Math.exp(-mean),n=0,prod=1;do{n++;prod*=r()}while(prod>stop);return n-1}
function noisyValue(p,signal,r){return Math.max(0,poisson(signal+p.background,r)+p.readNoise*gauss(r))}
function position(p,i){return (i-(p.N-1)/2)*p.pitch}
function compute(p){let cutX=[],cutY=[],r=rng(731);for(let i=0;i<p.N;i++){let x=position(p,i),f=x/(p.l*p.z),a=fields(p,f,0),b=fields(p,0,f);cutX.push({...a,x,f,noisy:noisyValue(p,a.signal,r)});cutY.push({...b,x,f})}
let peak=Math.max(...cutX.map(a=>a.rm),...cutY.map(a=>a.rm),1e-30);let edgeX=cutX.at(-1),edgeY=cutY.at(-1),posX=cutX.filter(a=>a.f>=0),posY=cutY.filter(a=>a.f>=0);
function usable(arr){let pass=arr.filter(a=>a.snr>=p.threshold&&a.rm>=.1*peak);return {last:pass.at(-1)?.f||0,fraction:pass.length/arr.length}}
return {p,cutX,cutY,peak,edgeX,edgeY,ux:usable(posX),uy:usable(posY)}}
