/* 拾光笔记 · 一点点交互 */
(() => {
  const root = document.documentElement;
  const themeButton = document.querySelector('[data-theme-toggle]');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const bgVideos = [...document.querySelectorAll('[data-bg-video]')];
  const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const compactQuery = window.matchMedia ? window.matchMedia('(max-width: 860px)') : null;

  function syncBackgroundVideo(theme) {
    if (!bgVideos.length) return;
    const allowed =
      !(motionQuery && motionQuery.matches) &&
      !(navigator.connection && navigator.connection.saveData);
    const isCompact = !!(compactQuery && compactQuery.matches);

    for (const video of bgVideos) {
      if (!allowed || video.dataset.bgVideo !== theme) {
        video.pause();
        continue;
      }

      const wantedSrc = isCompact
        ? video.dataset.srcMobile || video.dataset.src
        : video.dataset.src;

      if (!wantedSrc) continue;

      if (video.getAttribute('src') !== wantedSrc) {
        video.classList.remove('is-ready');
        video.muted = true;
        video.addEventListener(
          'canplay',
          () => {
            if (video.dataset.bgVideo !== root.dataset.theme) return;
            video.classList.add('is-ready');
            startBackgroundVideo(video);
          },
          { once: true },
        );
        video.src = wantedSrc;
        video.load();
        continue;
      }

      startBackgroundVideo(video);
    }
  }

  const resumeHandlers = new WeakMap();
  function startBackgroundVideo(video) {
    if (!video) return;
    const playing = video.play();
    if (playing && playing.catch) {
      playing.catch(() => {
        // Some mobile browsers block autoplay until the first tap.
        if (resumeHandlers.has(video)) return;
        const resume = () => {
          resumeHandlers.delete(video);
          document.removeEventListener('pointerdown', resume);
          document.removeEventListener('touchstart', resume);
          const backdrop = video.closest('.video-bg');
          if (backdrop && getComputedStyle(backdrop).display !== 'none') {
            startBackgroundVideo(video);
          }
        };
        resumeHandlers.set(video, resume);
        document.addEventListener('pointerdown', resume, { passive: true });
        document.addEventListener('touchstart', resume, { passive: true });
      });
    }
  }

  function applyTheme(theme) {
    root.dataset.theme = theme;
    if (themeMeta) themeMeta.setAttribute('content', theme === 'dark' ? '#08060c' : '#f8eef2');
    if (themeButton) {
      const next = theme === 'dark' ? '浅色' : '深色';
      themeButton.setAttribute('aria-label', `切换到${next}模式`);
      themeButton.setAttribute('title', `切换到${next}模式`);
    }
    syncBackgroundVideo(theme);
  }

  if (themeButton) {
    applyTheme(root.dataset.theme === 'dark' ? 'dark' : 'light');
    themeButton.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try {
        localStorage.setItem('shiguang-theme-v2', next);
      } catch {
        /* private mode or file:// — ignore */
      }
    });
  }

  if (motionQuery && motionQuery.addEventListener) {
    motionQuery.addEventListener('change', () => syncBackgroundVideo(root.dataset.theme === 'light' ? 'light' : 'dark'));
  }
  if (compactQuery && compactQuery.addEventListener) {
    compactQuery.addEventListener('change', () => syncBackgroundVideo(root.dataset.theme === 'light' ? 'light' : 'dark'));
  }

  // A subtle border under the sticky header once the page has moved.
  const header = document.querySelector('[data-site-header]');
  if (header) {
    const updateHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', updateHeader, { passive: true });
    updateHeader();
  }

  // Reading progress on article pages.
  const progressBar = document.querySelector('[data-reading-progress]');
  if (progressBar) {
    const updateProgress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      progressBar.style.transform = `scaleX(${ratio})`;
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    updateProgress();
  }

  // Highlight the heading currently in view in the table of contents.
  const tocLinks = [...document.querySelectorAll('.article-toc a')];
  if (tocLinks.length) {
    const headings = tocLinks
      .map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))))
      .filter(Boolean);

    const updateToc = () => {
      let currentId = '';
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top <= 150) currentId = heading.id;
        else break;
      }
      for (const link of tocLinks) {
        const active = link.hash === `#${currentId}`;
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
    };

    window.addEventListener('scroll', updateToc, { passive: true });
    updateToc();
  }

  // Copy button for fenced code blocks.
  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }

  for (const pre of document.querySelectorAll('.article-content pre')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'copy-code';
    button.textContent = '复制';
    button.setAttribute('aria-label', '复制代码');

    button.addEventListener('click', async () => {
      const code = pre.querySelector('code');
      try {
        await copyText(code ? code.innerText : pre.innerText);
        button.textContent = '已复制';
      } catch {
        button.textContent = '复制失败';
      }
      window.setTimeout(() => {
        button.textContent = '复制';
      }, 1600);
    });

    pre.appendChild(button);
  }
})();
