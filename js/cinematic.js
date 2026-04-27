// SRAS Cinematic Layer (shared across pages)
// Safe: only activates if data-cinematic="on" on <body> or page contains #bg3d.

(function () {
  const wantsCinematic = document.body?.getAttribute('data-cinematic') === 'on' || !!document.getElementById('bg3d');
  if (!wantsCinematic) return;

  function getTheme() {
    const explicit = document.body?.getAttribute('data-3d-theme');
    if (explicit === 'ngo' || explicit === 'volunteer') return explicit;

    const access = document.querySelector('meta[name="sras-access"]')?.getAttribute('content');
    if (access === 'ngo') return 'ngo';
    if (access === 'volunteer') return 'volunteer';

    const role = window.SRAS?.getRole?.();
    if (role === 'ngo') return 'ngo';
    if (role === 'volunteer') return 'volunteer';
    return 'volunteer';
  }

  // overlays
  if (!document.querySelector('.cin-vignette')) {
    const v = document.createElement('div');
    v.className = 'cin-vignette';
    document.body.appendChild(v);
  }
  if (!document.querySelector('.cin-noise')) {
    const n = document.createElement('div');
    n.className = 'cin-noise';
    document.body.appendChild(n);
  }

  // cursor glow
  const isTouch = window.matchMedia?.('(hover: none)')?.matches;
  if (!isTouch) {
    let dot = document.querySelector('.cin-cursor-dot');
    let halo = document.querySelector('.cin-cursor-halo');
    if (!dot) {
      dot = document.createElement('div');
      dot.className = 'cin-cursor-dot';
      document.body.appendChild(dot);
    }
    if (!halo) {
      halo = document.createElement('div');
      halo.className = 'cin-cursor-halo';
      document.body.appendChild(halo);
    }

    let tx = window.innerWidth / 2, ty = window.innerHeight / 2;
    let x = tx, y = ty, hx = tx, hy = ty;
    document.addEventListener('mousemove', (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    const tick = () => {
      x += (tx - x) * 0.22;
      y += (ty - y) * 0.22;
      hx += (tx - hx) * 0.08;
      hy += (ty - hy) * 0.08;
      dot.style.left = x + 'px';
      dot.style.top = y + 'px';
      halo.style.left = hx + 'px';
      halo.style.top = hy + 'px';
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // Lenis smooth scroll (if available)
  if (window.Lenis && window.gsap) {
    try {
      const lenis = new Lenis({ lerp: 0.08, smoothWheel: true, wheelMultiplier: 1.0 });
      lenis.on('scroll', () => window.ScrollTrigger && ScrollTrigger.update());
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
      window.__lenis = lenis;
    } catch {}
  }

  // GSAP scroll choreography (if available)
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.utils.toArray('.reveal').forEach((el) => {
      gsap.fromTo(el, { y: 22, opacity: 0 }, {
        y: 0, opacity: 1, duration: 0.9, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 90%' }
      });
    });
  }

  // Three.js background (if available + canvas exists)
  if (window.THREE) {
    const canvas = document.getElementById('bg3d');
    if (canvas) {
      const theme = getTheme();
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
      renderer.setSize(window.innerWidth, window.innerHeight, false);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 100);
      camera.position.set(0, 0.1, 6.3);

      // Lighting differs per role theme
      scene.add(new THREE.AmbientLight(theme === 'ngo' ? 0x7aa7ff : 0x88aaff, theme === 'ngo' ? 0.28 : 0.32));
      const key = new THREE.PointLight(0x00d278, theme === 'ngo' ? 1.6 : 2.0, 22); key.position.set(-3.0, 1.7, 5); scene.add(key);
      const fill = new THREE.PointLight(0x00b4ff, theme === 'ngo' ? 1.8 : 1.7, 24); fill.position.set(3.2, -0.4, 4.0); scene.add(fill);
      const rim = new THREE.PointLight(0xa855f7, theme === 'ngo' ? 0.9 : 1.1, 26); rim.position.set(0.0, 2.2, -3.2); scene.add(rim);

      const group = new THREE.Group();
      scene.add(group);

      let a, b, c, pts, netLines, grid;

      if (theme === 'ngo') {
        // Structured, data-driven theme: grid + network lines + clean geometry
        grid = new THREE.GridHelper(18, 36, 0x114a38, 0x10243a);
        grid.position.y = -2.2;
        grid.material.opacity = 0.18;
        grid.material.transparent = true;
        scene.add(grid);

        const matG = new THREE.MeshStandardMaterial({ color: 0x08121a, metalness: 0.65, roughness: 0.22, emissive: 0x00b4ff, emissiveIntensity: 0.06 });
        a = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), matG); a.position.set(-1.5, 0.15, 0.2);
        b = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 1), matG); b.position.set(1.6, -0.1, -0.1);
        c = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.22, 18, 64), matG); c.position.set(0.0, -1.05, -0.6);
        group.add(a, b, c);

        // Network points
        const nodeCount = 120;
        const nodes = [];
        const pGeo = new THREE.BufferGeometry();
        const pos = new Float32Array(nodeCount * 3);
        for (let i = 0; i < nodeCount; i++) {
          const x = (Math.random() - 0.5) * 10;
          const y = (Math.random() - 0.5) * 6;
          const z = (Math.random() - 0.5) * 8;
          nodes.push({ x, y, z });
          pos[i * 3 + 0] = x;
          pos[i * 3 + 1] = y;
          pos[i * 3 + 2] = z;
        }
        pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const pMat = new THREE.PointsMaterial({ color: 0x7fe6ff, size: 0.018, transparent: true, opacity: 0.55, depthWrite: false });
        pts = new THREE.Points(pGeo, pMat);
        scene.add(pts);

        // Network line segments (sparse)
        const segs = [];
        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const dx = nodes[i].x - nodes[j].x;
            const dy = nodes[i].y - nodes[j].y;
            const dz = nodes[i].z - nodes[j].z;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < 1.25) {
              segs.push(nodes[i].x, nodes[i].y, nodes[i].z, nodes[j].x, nodes[j].y, nodes[j].z);
            }
          }
        }
        const lGeo = new THREE.BufferGeometry();
        lGeo.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
        const lMat = new THREE.LineBasicMaterial({ color: 0x00b4ff, transparent: true, opacity: 0.12 });
        netLines = new THREE.LineSegments(lGeo, lMat);
        scene.add(netLines);
      } else {
        // Organic, human theme: soft flowing shapes + gentle particles
        const mats = [
          new THREE.MeshStandardMaterial({ color: 0x0b1220, metalness: 0.45, roughness: 0.35, emissive: 0x00d278, emissiveIntensity: 0.09 }),
          new THREE.MeshStandardMaterial({ color: 0x0b1220, metalness: 0.45, roughness: 0.32, emissive: 0x00b4ff, emissiveIntensity: 0.08 }),
          new THREE.MeshStandardMaterial({ color: 0x0b1220, metalness: 0.42, roughness: 0.40, emissive: 0xa855f7, emissiveIntensity: 0.06 })
        ];
        a = new THREE.Mesh(new THREE.SphereGeometry(0.95, 44, 30), mats[0]); a.position.set(-1.45, 0.2, 0.0);
        b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 3), mats[1]); b.position.set(1.55, -0.15, -0.25);
        c = new THREE.Mesh(new THREE.TorusKnotGeometry(0.55, 0.18, 140, 16), mats[2]); c.position.set(0.0, -1.05, -0.7);
        group.add(a, b, c);

        const pCount = 1200;
        const pGeo = new THREE.BufferGeometry();
        const pos = new Float32Array(pCount * 3);
        for (let i = 0; i < pCount; i++) {
          pos[i * 3 + 0] = (Math.random() - 0.5) * 12;
          pos[i * 3 + 1] = (Math.random() - 0.5) * 8;
          pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
        }
        pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const pMat = new THREE.PointsMaterial({ color: 0xaeeaff, size: 0.012, transparent: true, opacity: 0.45, depthWrite: false });
        pts = new THREE.Points(pGeo, pMat);
        scene.add(pts);
      }

      let mx = 0, my = 0, smx = 0, smy = 0;
      document.addEventListener('mousemove', (e) => {
        mx = (e.clientX / window.innerWidth) - 0.5;
        my = (e.clientY / window.innerHeight) - 0.5;
      }, { passive: true });

      const clock = new THREE.Clock();
      const render = () => {
        const t = clock.getElapsedTime();
        smx += (mx - smx) * 0.08;
        smy += (my - smy) * 0.08;

        if (theme === 'ngo') {
          group.rotation.y = t * 0.10 + smx * 0.45;
          group.rotation.x = -t * 0.06 + smy * 0.28;
          a.rotation.y = t * 0.14;
          b.rotation.x = t * 0.18;
          c.rotation.z = t * 0.10;
          if (grid) grid.rotation.y = t * 0.02;
          if (netLines) netLines.rotation.y = t * 0.02 + smx * 0.06;
        } else {
          group.rotation.y = t * 0.15 + smx * 0.5;
          group.rotation.x = -t * 0.10 + smy * 0.4;
          a.rotation.z = t * 0.12;
          b.rotation.x = t * 0.20;
          c.position.y = -1.05 + Math.sin(t * 0.8) * 0.07;
        }

        if (pts) {
          pts.rotation.y = t * (theme === 'ngo' ? 0.015 : 0.025) + smx * 0.05;
          pts.rotation.x = t * (theme === 'ngo' ? 0.012 : 0.02) + smy * 0.04;
        }

        camera.position.x = smx * 0.5;
        camera.position.y = 0.1 + smy * 0.32;
        camera.lookAt(0, 0, 0);

        renderer.render(scene, camera);
        requestAnimationFrame(render);
      };
      requestAnimationFrame(render);

      window.addEventListener('resize', () => {
        const w = window.innerWidth, h = window.innerHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      });
    }
  }
})();

