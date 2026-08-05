/* ============================================================
   NAV: smooth scroll + fixed-header offset + mobile drawer
   ============================================================ */
(function(){
  var header = document.querySelector('header');
  var headerH = header.offsetHeight;

  document.querySelectorAll('.nav-link').forEach(function(link){
    link.addEventListener('click', function(e){
      var targetId = link.getAttribute('href');
      if(targetId.charAt(0) !== '#') return;
      var target = document.querySelector(targetId);
      if(!target) return;
      e.preventDefault();
      var top = target.getBoundingClientRect().top + window.pageYOffset - headerH - 8;
      window.scrollTo({ top: top, behavior: 'smooth' });
      closeDrawer();
    });
  });

  var toggle = document.getElementById('navToggle');
  var drawer = document.getElementById('mobileDrawer');
  function closeDrawer(){
    drawer.classList.remove('open');
    toggle.setAttribute('aria-expanded','false');
  }
  toggle.addEventListener('click', function(){
    var open = drawer.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
})();

/* ============================================================
   SCROLL REVEAL
   ============================================================ */
(function(){
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = document.querySelectorAll('.reveal');
  if(reduced || !('IntersectionObserver' in window)){
    items.forEach(function(el){ el.classList.add('in-view'); });
    return;
  }
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if(entry.isIntersecting){
        entry.target.classList.add('in-view');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -60px 0px' });
  items.forEach(function(el){ io.observe(el); });
})();

/* ============================================================
   CONTACT FORMS — demo submit handling (no backend attached)
   ============================================================ */
function wireForm(formId, successId){
  var form = document.getElementById(formId);
  var success = document.getElementById(successId);
  if(!form) return;
  form.addEventListener('submit', function(e){
    e.preventDefault();
    var phone = form.querySelector('input[type="tel"]');
    if(!phone.value.trim()){
      phone.closest('.input-shell').style.borderColor = 'var(--danger)';
      phone.focus();
      return;
    }
    // NOTE: connect this to your backend / CRM endpoint, e.g.:
    // fetch('/api/leads', { method:'POST', body: JSON.stringify({phone: phone.value, ...}) })
    success.classList.add('show');
    form.reset();
    setTimeout(function(){ success.classList.remove('show'); }, 6000);
  });
}
wireForm('purchaseForm', 'purchaseSuccess');
wireForm('supportForm', 'supportSuccess');

/* ============================================================
   HERO — lightweight Three.js "endoscope tunnel"
   ============================================================ */
(function(){
  var canvas = document.getElementById('hero-canvas');
  var wrapEl = canvas.closest('.hero');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!window.THREE || !wrapEl) return;

  var renderer, scene, camera, ringsGroup, particles, glowSprite;
  var w, h, raf = null, visible = true;
  var clock = new THREE.Clock();

  function makeGlowTexture(){
    var size = 256;
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2);
    g.addColorStop(0, 'rgba(220,240,255,0.95)');
    g.addColorStop(0.35, 'rgba(0,122,255,0.45)');
    g.addColorStop(1, 'rgba(0,122,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0,0,size,size);
    return new THREE.CanvasTexture(c);
  }

  function init(){
    try{
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    } catch(err){ return false; }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(58, 1, 0.1, 100);
    camera.position.set(0, 0, 6);

    ringsGroup = new THREE.Group();
    var ringCount = 16;
    for(var i=0; i<ringCount; i++){
      var t = i / (ringCount - 1);
      var z = -i * 4.2;
      var radius = 2.1 + Math.sin(i * 0.7) * 0.12;
      var geo = new THREE.TorusGeometry(radius, 0.018, 6, 40);
      var opacity = 0.55 * (1 - t) + 0.05;
      var color = new THREE.Color().setHSL(0.60, 0.95, 0.45 + 0.25*(1-t));
      var mat = new THREE.MeshBasicMaterial({ color: color, transparent:true, opacity: opacity });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.z = z;
      mesh.rotation.x = Math.PI/2;
      mesh.userData.baseZ = z;
      ringsGroup.add(mesh);
    }
    scene.add(ringsGroup);

    // glow sprite at the far end of the tunnel (the "scope light")
    var glowTex = makeGlowTexture();
    var glowMat = new THREE.SpriteMaterial({ map: glowTex, color:0xffffff, transparent:true, depthWrite:false, blending: THREE.AdditiveBlending });
    glowSprite = new THREE.Sprite(glowMat);
    glowSprite.scale.set(9, 9, 1);
    glowSprite.position.set(0, 0, -66);
    scene.add(glowSprite);

    // particles drifting toward camera
    var pCount = 180;
    var positions = new Float32Array(pCount * 3);
    for(var j=0; j<pCount; j++){
      var ang = Math.random() * Math.PI * 2;
      var rad = Math.random() * 1.7;
      positions[j*3]   = Math.cos(ang) * rad;
      positions[j*3+1] = Math.sin(ang) * rad;
      positions[j*3+2] = -Math.random() * 64;
    }
    var pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    var pMat = new THREE.PointsMaterial({
        color: 0x66b3ff,
        size: 0.045,
        transparent:true,
        opacity:0.75,
        blending: THREE.AdditiveBlending,
        depthWrite:false
    });
    particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    resize();
    return true;
  }

  function resize(){
    var rect = wrapEl.getBoundingClientRect();
    w = rect.width; h = rect.height;
    if(!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function renderOnce(){
    renderer.render(scene, camera);
  }

  function animate(){
    if(!visible){ raf = null; return; }
    var t = clock.getElapsedTime();

    ringsGroup.rotation.z = t * 0.05;
    camera.position.x = Math.sin(t * 0.18) * 0.22;
    camera.position.y = Math.cos(t * 0.15) * 0.14;
    camera.lookAt(0, 0, -20);

    var pos = particles.geometry.attributes.position;
    for(var i=0; i<pos.count; i++){
      var z = pos.getZ(i) + 0.045;
      if(z > 2){ z = -64; }
      pos.setZ(i, z);
    }
    pos.needsUpdate = true;

    renderOnce();
    raf = requestAnimationFrame(animate);
  }

  if(!init()) return;

  if(reduced){
    renderOnce();
  } else {
    raf = requestAnimationFrame(animate);
  }

  window.addEventListener('resize', function(){
    resize();
    if(reduced) renderOnce();
  });

  if('IntersectionObserver' in window){
    var obs = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        visible = entry.isIntersecting;
        if(visible && !raf && !reduced){ raf = requestAnimationFrame(animate); }
      });
    }, { threshold: 0.05 });
    obs.observe(wrapEl);
  }
})();