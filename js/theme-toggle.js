(function(){
const $=s=>document.querySelector(s);
{const root=document.documentElement,btn=$('#tg'),meta=document.querySelector('meta[name=theme-color]'),RM=matchMedia('(prefers-reduced-motion:reduce)').matches,BG={dark:'#080b17',light:'#f8fbff'};let busy=false;
const get=()=>root.getAttribute('data-theme')==='light'?'light':'dark';
const sync=()=>{const t=get();btn.setAttribute('aria-checked',t==='dark');btn.title=t==='dark'?'Switch to light mode':'Switch to dark mode';if(meta)meta.content=BG[t]};
const apply=(t,save)=>{root.setAttribute('data-theme',t);if(save)try{localStorage.setItem('ff-theme',t)}catch(_){}sync()};
sync();
btn.addEventListener('click',()=>{if(busy)return;const next=get()==='dark'?'light':'dark';
  if(RM){apply(next,true);return}busy=true;
  if(document.startViewTransition){const vt=document.startViewTransition(()=>apply(next,true));
    vt.finished.catch(()=>{}).finally(()=>{busy=false})}
  else if(root.animate){const out=root.animate({opacity:[1,0]},{duration:140,easing:'ease-in',fill:'forwards'});
    out.onfinish=()=>{apply(next,true);const incoming=root.animate({opacity:[0,1]},{duration:180,easing:'ease-out'});incoming.onfinish=()=>{out.cancel();busy=false}}}
  else{apply(next,true);busy=false}});
}
})();
