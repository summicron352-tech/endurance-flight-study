// The collector receives event names only. Dates used for deduplication stay on this device.
(() => {
  if (location.hostname !== 'summicron352-tech.github.io' ||
      !location.pathname.startsWith('/endurance-flight-study/') ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;

  const endpoint = 'https://script.google.com/macros/s/AKfycbwjW8tEfOsC5F5IKjV1nO9WA8-umlyJKQ04JHJeBJ5pDkKyxg0II8VqDf--sNS2_YJHKQ/exec';
  const clock = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const memory = new Map();

  function count(...names) {
    const today = clock.format(new Date());
    const entries = [];
    for (const name of names) {
      const key = 'endurance:v1:' + name;
      let last = memory.get(key);
      try {
        last = localStorage.getItem(key) || last;
        if (last !== today) localStorage.setItem(key, today);
      } catch {
        // Restricted storage still permits deduplication within this page.
      }
      if (last === today) continue;
      memory.set(key, today);
      entries.push(last ? name : 'new:' + name);
    }
    if (!entries.length) return;
    fetch(endpoint, {
      method: 'POST', body: entries.join(','), mode: 'no-cors',
      credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true
    }).catch(() => {
      // Allow a later visit to retry after a network failure.
      for (const entry of entries) {
        const key = 'endurance:v1:' + entry.replace(/^new:/, '');
        const previous = entry.startsWith('new:') ? '' : 'seen';
        if (memory.get(key) === today) memory.set(key, previous);
        try {
          if (localStorage.getItem(key) === today) localStorage.setItem(key, previous);
        } catch { /* Storage disabled. */ }
      }
    });
  }

  function visit() {
    const fromYouTube = /^https?:\/\/(?:[\w-]+\.)*(?:youtube\.com|youtu\.be)\//i.test(document.referrer);
    if (fromYouTube) count('visit', 'youtube');
    else count('visit');
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', visit, { once: true });
  else visit();

  document.querySelectorAll('a[download]').forEach(link => {
    const file = link.pathname.split('/').pop();
    if (file === 'endurance-silent.mp4') link.addEventListener('click', () => count('silent'));
    if (file.endsWith('.glb')) link.addEventListener('click', () => count('models', file.slice(0, -4)));
  });

  const video = document.querySelector('video');
  if (!video) return;
  video.addEventListener('playing', () => count('play'));
  function checkProgress() {
    if (!Number.isFinite(video.duration) || video.duration <= 0) return;
    // Sum played ranges, so seeking to the end cannot simulate watching the film.
    const played = video.played;
    let seconds = 0;
    for (let i = 0; i < played.length; i++) seconds += played.end(i) - played.start(i);
    if (seconds >= video.duration * 0.9) {
      count('complete');
      video.removeEventListener('timeupdate', checkProgress);
    }
  }
  video.addEventListener('timeupdate', checkProgress);
})();
