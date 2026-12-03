(() => {
  const canvas = document.getElementById('roomCanvas');
  if (!canvas) return;

  const loadScript = (src) =>
    new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });

  let booted = false;
  const boot = async () => {
    if (booted) return;
    booted = true;
    try {
      await loadScript('vendor/three.min.js');
      const { startRoomScene } = await import('./room-scene.js?v=mobile-all1');
      startRoomScene(canvas);
    } catch (err) {
      console.warn('3D room unavailable; keeping poster fallback', err);
    }
  };

  const arm = () => {
    const hero = document.querySelector('.room-hero');
    if (!hero) return;
    // Start the download immediately. The poster remains visible until WebGL is ready.
    boot();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arm, { once: true });
  } else {
    arm();
  }
})();
