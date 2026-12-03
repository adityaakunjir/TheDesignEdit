(() => {
  const canvas = document.getElementById('roomCanvas');
  if (!canvas) return;

  const isConstrained = () => {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    return (
      (navigator.deviceMemory && navigator.deviceMemory <= 4) ||
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      Boolean(conn && conn.saveData) ||
      Boolean(conn && ['2g', 'slow-2g', '3g'].includes(conn.effectiveType))
    );
  };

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
    if (booted || isConstrained()) return;
    booted = true;
    try {
      await loadScript('vendor/three.min.js');
      const { startRoomScene } = await import('./room-scene.js?v=mobile-hero9');
      startRoomScene(canvas);
    } catch (err) {
      console.warn('3D room unavailable; keeping poster fallback', err);
    }
  };

  const arm = () => {
    if (isConstrained()) return;
    const hero = document.querySelector('.room-hero');
    if (!hero || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      if (!entries[0]?.isIntersecting) return;
      io.disconnect();
      const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 800));
      idle(boot, { timeout: 2200 });
    }, { rootMargin: '100px' });
    io.observe(hero);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arm, { once: true });
  } else {
    arm();
  }
})();
