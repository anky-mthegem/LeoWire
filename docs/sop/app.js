(function () {
  const root = document.documentElement;
  const themeBtn = document.getElementById('theme-toggle');
  const searchInput = document.getElementById('sop-search');
  const searchCount = document.getElementById('search-count');
  const sections = Array.from(document.querySelectorAll('.section-card'));
  const tocLinks = Array.from(document.querySelectorAll('.toc-link'));

  // Theme toggle
  function applyTheme(mode) {
    root.classList.toggle('dark', mode === 'dark');
    if (themeBtn) {
      themeBtn.textContent = mode === 'dark' ? 'Light Mode' : 'Dark Mode';
    }
    try {
      localStorage.setItem('leowire_sop_theme', mode);
    } catch (_) {
      // ignore storage errors
    }
  }

  let initialTheme = 'light';
  try {
    const saved = localStorage.getItem('leowire_sop_theme');
    if (saved === 'dark' || saved === 'light') initialTheme = saved;
  } catch (_) {
    // ignore
  }
  applyTheme(initialTheme);

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      const next = root.classList.contains('dark') ? 'light' : 'dark';
      applyTheme(next);
    });
  }

  // Live search filter
  if (searchInput) {
    searchInput.addEventListener('input', function () {
      const q = searchInput.value.trim().toLowerCase();
      let visible = 0;

      sections.forEach(function (sec) {
        const text = (sec.textContent || '').toLowerCase();
        const match = !q || text.includes(q);
        sec.classList.toggle('hidden', !match);
        if (match) visible++;
      });

      if (searchCount) {
        searchCount.textContent = q ? visible + ' of ' + sections.length + ' sections' : '';
      }
    });
  }

  // Active TOC highlight on scroll
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute('id');
            tocLinks.forEach(function (link) {
              link.classList.toggle('active', link.getAttribute('href') === '#' + id);
            });
          }
        });
      },
      { rootMargin: '-20% 0px -65% 0px' }
    );
    sections.forEach(function (sec) {
      observer.observe(sec);
    });
  }

  // Screenshot lightbox
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCap = document.getElementById('lightbox-caption');
  const lightboxClose = document.getElementById('lightbox-close');

  function closeLightbox() {
    if (lightbox) lightbox.classList.remove('open');
  }

  document.querySelectorAll('.screenshot-figure img').forEach(function (img) {
    img.addEventListener('click', function () {
      if (!lightbox || !lightboxImg) return;
      lightboxImg.setAttribute('src', img.getAttribute('src') || '');
      lightboxImg.setAttribute('alt', img.getAttribute('alt') || '');
      if (lightboxCap) {
        const fig = img.closest('figure');
        const cap = fig ? fig.querySelector('figcaption') : null;
        lightboxCap.textContent = cap ? cap.textContent : img.getAttribute('alt') || '';
      }
      lightbox.classList.add('open');
    });
  });

  if (lightboxClose) {
    lightboxClose.addEventListener('click', closeLightbox);
  }
  if (lightbox) {
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeLightbox();
  });
})();
