(function(){
const content=document.getElementById('page-content');
const fragments=['pdf','images','audio-video','utilities','privacy','terms'];

function loadScript(src){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=src;
    const scriptUrl=new URL(src,document.baseURI).href;
    const cleanup=()=>window.removeEventListener('error',onRuntimeError);
    const onRuntimeError=event=>{
      if(event.filename!==scriptUrl)return;
      cleanup();
      script.remove();
      reject(new Error('Could not initialize '+src+': '+event.message));
    };
    window.addEventListener('error',onRuntimeError);
    script.onload=()=>{cleanup();resolve()};
    script.onerror=()=>{cleanup();script.remove();reject(new Error('Could not load '+src+'.'))};
    document.body.appendChild(script);
  });
}

async function initialize(){
  if(location.protocol==='file:')throw new Error('Run the site through an HTTP server; browsers block loading its page fragments from file://.');
  const parts=await Promise.all(fragments.map(async name=>{
    const response=await fetch('pages/'+name+'.html');
    if(!response.ok)throw new Error('Could not load pages/'+name+'.html ('+response.status+').');
    return response.text();
  }));
  content.insertAdjacentHTML('beforeend',parts.join('\n'));
  await loadScript('js/app.js');
  await loadScript('js/theme-toggle.js');
}

initialize().catch(error=>{
  console.error('Doklume page initialization failed:',error);
  content.append(Object.assign(document.createElement('p'),{
    className:'st er',
    role:'alert',
    textContent:'The page could not load: '+(error.message||error)+'. Refresh to try again.'
  }));
});
})();
