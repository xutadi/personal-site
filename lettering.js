(() => {
  const wordmarkNames = {
    "徐塔迪": "hero",
    "写小说的工程师": "subtitle",
    "作品集": "works",
    "友情岔路口": "project",
    "nav:作品集": "nav-works",
    "nav:关于": "nav-about",
    "nav:留言墙": "nav-notes",
    "nav:联系": "nav-contact",
  };

  const root = document.body;
  const source = document.currentScript.src;
  const areas = [
    '.skip-link', '.nav-tab', '.menu-toggle', '.desk-intro', '.desk-drag-cue', '[data-dialogue]',
    '.desk-controls', '#works-heading', '.work-category-tab', '.work-card-copy',
    '.works-all', '.works-next', '.about-note', '.contact-main', '.ticker-items', '.work-dialog',
    '.guestbook-brand h1', '.guestbook-actions', '.guestbook-note', '.owner-note',
    '.guestbook > .wall-status', '.guestbook > button',
    '.projects-main h1', '.projects-intro', '.paper-note h2', '.paper-note p',
    '.project-entry h1', '.project-entry p', '.project-launch',
  ].join(',');
  const graphicOnly = '.lettering-run, .site-stamp, .sr-only, .wechat-request-address, .wechat-handle, .guestbook-back-arrow, script, style, svg';
  const titles = '.desk-intro, #works-heading, .about-note h2, .work-card-title, .work-dialog h2, .guestbook-brand h1, .owner-note h2, .projects-main h1, .project-entry h1, .paper-note h2, .project-wall-title';
  const artwork = new Map();

  function paintedText(text, image, wordmark = false) {
    const glyph = document.createElement('span');
    glyph.className = wordmark ? 'lettering-glyph lettering-mark' : 'lettering-glyph';
    glyph.style.setProperty('--lettering-art', image);
    glyph.textContent = text;
    return glyph;
  }

  function letter(node) {
    const parent = node.parentElement;
    const value = node.nodeValue;
    const text = value.trim();
    if (!text || !parent?.closest(areas) || parent.closest(graphicOnly)) return;

    const navigation = parent.closest('.nav-tab, .about-eyebrow');
    const display = parent.closest(titles);
    const wordmark = navigation || !display ? artwork.get('nav:' + text) ?? artwork.get(text) : artwork.get(text);
    if (!wordmark) return;

    const run = document.createElement('span');
    run.className = 'lettering-run';
    const start = value.indexOf(text);
    run.append(value.slice(0, start), paintedText(text, wordmark, true), value.slice(start + text.length));
    node.replaceWith(run);
    return Boolean(parent.closest('.guestbook-board .guestbook-note'));
  }

  function collect(node, pending) {
    if (node.nodeType === Node.TEXT_NODE) {
      pending.add(node);
    } else if (node.nodeType === Node.ELEMENT_NODE && !node.closest(graphicOnly)) {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) pending.add(walker.currentNode);
    }
  }

  function applyLettering(pending) {
    let wallChanged = false;
    for (const node of pending) {
      if (node.isConnected && letter(node)) wallChanged = true;
    }
    if (wallChanged) document.dispatchEvent(new Event('guestbook-lettering'));
  }

  async function start() {
    await Promise.all(Object.entries(wordmarkNames).map(async ([word, name]) => {
      const image = new Image();
      image.src = new URL('./assets/lettering/' + name + '.png', source).href;
      try {
        await image.decode();
        artwork.set(word, 'url("' + image.src + '")');
      } catch {
        // Outlines and native text are still available if a wordmark cannot load.
      }
    }));
    const pending = new Set();
    collect(root, pending);
    applyLettering(pending);
    // Include content inserted after the first render, including new guestbook pages.
    new MutationObserver(records => {
      const changed = new Set();
      for (const record of records) {
        if (record.type === 'characterData') collect(record.target, changed);
        else for (const added of record.addedNodes) collect(added, changed);
      }
      applyLettering(changed);
    }).observe(root, { childList: true, characterData: true, subtree: true });
  }

  start();
})();
