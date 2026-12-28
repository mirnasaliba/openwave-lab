'use strict';
const arr=N=>new Float64Array(N*N);
function fft1(re,im,inverse){const N=re.length;for(let i=1,j=0;i<N;i++){let b=N>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
for(let len=2;len<=N;len*=2){let th=(inverse?2:-2)*PI/len,wr0=Math.cos(th),wi0=Math.sin(th);for(let i=0;i<N;i+=len){let wr=1,wi=0;for(let j=0;j<len/2;j++){let a=i+j,b=a+len/2,tr=wr*re[b]-wi*im[b],ti=wr*im[b]+wi*re[b],ur=re[a],ui=im[a];re[a]=ur+tr;im[a]=ui+ti;re[b]=ur-tr;im[b]=ui-ti;let t=wr*wr0-wi*wi0;wi=wr*wi0+wi*wr0;wr=t}}}if(inverse)for(let i=0;i<N;i++){re[i]/=N;im[i]/=N}}
function fft2(re,im,N,inverse=false){let rr=new Float64Array(N),ii=new Float64Array(N);for(let y=0;y<N;y++){rr.set(re.subarray(y*N,(y+1)*N));ii.set(im.subarray(y*N,(y+1)*N));fft1(rr,ii,inverse);re.set(rr,y*N);im.set(ii,y*N)}for(let x=0;x<N;x++){for(let y=0;y<N;y++){rr[y]=re[y*N+x];ii[y]=im[y*N+x]}fft1(rr,ii,inverse);for(let y=0;y<N;y++){re[y*N+x]=rr[y];im[y*N+x]=ii[y]}}return {re,im}}
function cv(a,b,N){return ((a%N+N)%N)+((b%N+N)%N)*N}
