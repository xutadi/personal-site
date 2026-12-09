(() => {
  // Mirror homepage mobile menu behavior 1:1.
  const menu = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#site-nav');

  if (menu && nav) {
    const setMenu = (open) => {
      menu.setAttribute('aria-expanded', String(open));
      nav.toggleAttribute('data-open', open);
      document.body.toggleAttribute('data-menu-open', open);
    };

    menu.addEventListener('click', () => {
      setMenu(menu.getAttribute('aria-expanded') !== 'true');
    });

    nav.addEventListener('click', (event) => {
      if (event.target.closest('a')) setMenu(false);
    });

    document.addEventListener('click', (event) => {
      if (!nav.contains(event.target) && !menu.contains(event.target)) setMenu(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menu.focus();
      }
    });
  }

  // Category filter on /posts/ archive page (supports ?category=...).
  const catBar = document.querySelector('[data-category-bar]');
  if (catBar) {
    const catButtons = [...catBar.querySelectorAll('[data-category]')];
    const postCards = [...document.querySelectorAll('.post-list .post-card')];
    const validCats = new Set(catButtons.map((btn) => btn.dataset.category));

    const applyCategory = (cat, syncUrl = false) => {
      const selected = cat && validCats.has(cat) ? cat : 'all';
      for (const btn of catButtons) {
        btn.setAttribute('aria-pressed', String(btn.dataset.category === selected));
      }
      for (const card of postCards) {
        card.hidden = selected !== 'all' && card.dataset.category !== selected;
      }
      if (syncUrl) {
        const url = new URL(window.location.href);
        if (selected === 'all') {
          url.searchParams.delete('category');
        } else {
          url.searchParams.set('category', selected);
        }
        window.history.replaceState(null, '', url);
      }
    };

    for (const btn of catButtons) {
      btn.addEventListener('click', () => applyCategory(btn.dataset.category, true));
    }

    const initialCat = new URLSearchParams(window.location.search).get('category');
    if (initialCat) {
      applyCategory(initialCat, false);
    }
  }

  // Click-to-zoom lightbox for article body images.
  const images = [...document.querySelectorAll('.post-body img')];
  if (!images.length) return;

  const isEnglish = document.documentElement.lang === 'en';
  const labels = isEnglish ? {
    preview: 'Article image preview',
    prev: 'Previous image',
    next: 'Next image',
    actual: 'Actual size (1:1)',
    fit: 'Fit to screen',
    close: 'Close',
    image: 'Article image',
    enlarge: 'Enlarge image',
    enlargeWithoutAlt: 'Enlarge image',
    describe: (alt) => `Enlarge image: ${alt}`,
  } : {
    preview: '原图预览',
    prev: '上一张',
    next: '下一张',
    actual: '1:1 原图',
    fit: '适应屏幕',
    close: '关闭',
    image: '文章配图原图',
    enlarge: '点击放大',
    enlargeWithoutAlt: '点击放大查看原图',
    describe: (alt) => `点击放大查看原图：${alt}`,
  };
  const dialog = document.createElement('dialog');
  dialog.className = 'post-lightbox';
  dialog.setAttribute('aria-label', labels.preview);

  const bar = document.createElement('div');
  bar.className = 'post-lightbox-bar';

  const counter = document.createElement('span');
  counter.className = 'post-lightbox-counter';
  counter.setAttribute('data-lb-counter', '');
  if (images.length <= 1) counter.hidden = true;

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'post-lightbox-btn';
  prevBtn.textContent = labels.prev;
  if (images.length <= 1) prevBtn.hidden = true;

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'post-lightbox-btn';
  nextBtn.textContent = labels.next;
  if (images.length <= 1) nextBtn.hidden = true;

  const zoomBtn = document.createElement('button');
  zoomBtn.type = 'button';
  zoomBtn.className = 'post-lightbox-btn';
  zoomBtn.setAttribute('data-lb-zoom', '');
  zoomBtn.setAttribute('aria-pressed', 'false');
  zoomBtn.textContent = labels.actual;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'post-lightbox-btn post-lightbox-close';
  closeBtn.setAttribute('data-lb-close', '');
  closeBtn.textContent = labels.close;

  bar.append(counter, prevBtn, nextBtn, zoomBtn, closeBtn);

  const stage = document.createElement('div');
  stage.className = 'post-lightbox-stage';

  const fullImg = document.createElement('img');
  fullImg.className = 'post-lightbox-img';
  fullImg.setAttribute('data-lb-img', '');
  fullImg.alt = '';
  stage.append(fullImg);

  const caption = document.createElement('p');
  caption.className = 'post-lightbox-caption';
  caption.setAttribute('data-lb-caption', '');
  caption.hidden = true;

  dialog.append(bar, stage, caption);
  document.body.append(dialog);

  let activeIndex = 0;
  let lastTrigger = null;
  const triggers = [];

  function setActualZoom(actual) {
    dialog.classList.toggle('is-actual', actual);
    zoomBtn.setAttribute('aria-pressed', String(actual));
    zoomBtn.textContent = actual ? labels.fit : labels.actual;
  }

  function showImage(index) {
    activeIndex = (index + images.length) % images.length;
    const sourceImg = images[activeIndex];
    const figCaption = sourceImg.closest('figure')?.querySelector('figcaption')?.textContent.trim() || '';
    const captionText = figCaption || sourceImg.getAttribute('alt')?.trim() || '';

    fullImg.src = sourceImg.currentSrc || sourceImg.src;
    fullImg.alt = sourceImg.alt || captionText || labels.image;

    if (images.length > 1) {
      counter.textContent = `${activeIndex + 1} / ${images.length}`;
    }

    if (captionText) {
      caption.textContent = captionText;
      caption.hidden = false;
    } else {
      caption.textContent = '';
      caption.hidden = true;
    }

    setActualZoom(false);
    stage.scrollTo(0, 0);
  }

  function openLightbox(index, trigger) {
    lastTrigger = trigger;
    showImage(index);
    if (!dialog.open) dialog.showModal();
  }

  images.forEach((img, index) => {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'post-img-trigger';
    const altText = img.getAttribute('alt')?.trim();
    trigger.setAttribute('aria-label', altText ? labels.describe(altText) : labels.enlargeWithoutAlt);

    const badge = document.createElement('span');
    badge.className = 'post-img-badge';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = labels.enlarge;

    img.replaceWith(trigger);
    trigger.append(img, badge);
    triggers.push(trigger);

    trigger.addEventListener('click', () => openLightbox(index, trigger));
  });

  prevBtn.addEventListener('click', () => showImage(activeIndex - 1));
  nextBtn.addEventListener('click', () => showImage(activeIndex + 1));
  zoomBtn.addEventListener('click', () => setActualZoom(!dialog.classList.contains('is-actual')));
  fullImg.addEventListener('click', () => setActualZoom(!dialog.classList.contains('is-actual')));
  closeBtn.addEventListener('click', () => dialog.close());

  stage.addEventListener('click', (event) => {
    if (event.target === stage) dialog.close();
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  document.addEventListener('keydown', (event) => {
    if (!dialog.open || images.length <= 1) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      showImage(activeIndex - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      showImage(activeIndex + 1);
    }
  });

  dialog.addEventListener('close', () => {
    setActualZoom(false);
    const target = lastTrigger || triggers[activeIndex];
    if (target?.isConnected) target.focus();
  });
})();
