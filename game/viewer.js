// Render the actual match rig on demand, without a second animation loop.
(()=>{
  const T=THREE;
  WC.showPlayer=(panel,options)=>{
    const canvas=panel.querySelector('canvas');
    const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.outputColorSpace=T.SRGBColorSpace;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.05,12);
    const model=new WC.PlayerModel(options);
    scene.add(model.root,new T.HemisphereLight(0xe4f3ff,0x736053,1.55));
    for(const [color,intensity,x,y,z] of [[0xffecd6,2.05,3,5,4],[0xa6dbff,2.6,-4,2,-3],[0xd7efff,.82,-3,3,5]]){
      const light=new T.DirectionalLight(color,intensity);
      light.position.set(x,y,z);scene.add(light);
    }
    let angle=-.36,zoom=false,drag=null,closed=false;
    model.update({heading:0,time:.3});
    const h=model.body.scale.y;
    function render(){
      const w=canvas.clientWidth,height=canvas.clientHeight;
      if(closed||!w||!height)return;
      camera.aspect=w/height;camera.updateProjectionMatrix();
      renderer.setSize(w,height,false);
      const target=zoom?1.415: .895;
      camera.position.set(0,h*(target+(zoom?.28:.45)),h*(zoom?1.42:3.58));
      camera.lookAt(0,target*h,0);
      model.root.rotation.y=angle;renderer.render(scene,camera);
    }
    canvas.onpointerdown=e=>{
      if(drag)return;
      canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,angle};
    };
    canvas.onpointermove=e=>{
      if(e.pointerId!==drag?.id)return;
      angle=drag.angle+(e.clientX-drag.x)*Math.PI*2/canvas.clientWidth;
      render();
    };
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};
    panel.onclick=e=>{
      const key=e.target.closest('[data-view]')?.dataset.view;
      if(!key)return;
      if(key==='zoom'){
        zoom=!zoom;
        panel.dataset.zoom=String(zoom);
        panel.querySelector('[data-view=zoom]').textContent=zoom?'全身':'近景';
      }else angle+=key==='left'?-.52:.52;
      render();
    };
    const observer=new ResizeObserver(render);observer.observe(canvas);
    WC.faceReady.then(render);render();
    return ()=>{closed=true;observer.disconnect();model.destroy();renderer.dispose();renderer.forceContextLoss();};
  };
})();
