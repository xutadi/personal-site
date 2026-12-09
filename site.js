(() => {
  const isEn = document.documentElement.lang.toLowerCase().startsWith('en');
  const rootBase = new URL(document.documentElement.dataset.root || './', document.baseURI);
  const rawContent = window.siteContent ?? {};
  const content = isEn && rawContent.locales?.en ? { ...rawContent, ...rawContent.locales.en } : rawContent;
  const ui = isEn
    ? {
        dialogue1: 'Scroll down to check out my builds and indie projects.',
        dialogue2: 'Open Works for AI, vibe coding, book picks, and fiction notes.',
        deskReset: 'Desk reset.',
        itemReturned: 'Item returned.',
        tickerPlay: 'Resume ticker',
        tickerPause: 'Pause ticker',
        myRole: (text) => `My role: ${text}`,
        openProject: 'Open project',
        projectCount: (n) => `${n} ${n === 1 ? 'project' : 'projects'}`,
        expandDevNote: 'Expand builder note',
        collapseDevNote: 'Collapse builder note',
        moveNote: (title) => `Move sticky note: ${title}`,
        viewProject: 'View project',
        projectTitleSuffix: (title) => `${title}｜Tadi Xu`,
        projectNotFound: 'Project not found',
        qrHelp: (app) => `Scan with ${app}. On mobile, save the QR code first and scan from your album.`,
        qrAlt: (name) => `${name} QR code`,
        wechatSubject: 'WeChat Group Request',
        wechatBody: 'Hi! I would like to join the site WeChat group. Thank you!',
        wechatUnavailable: 'Group invites are currently closed.',
        wechatAdminHeading: 'Reach Assistant',
        wechatGroupHeading: 'WeChat Group',
        wechatGroupQrAlt: 'WeChat group QR code',
        wechatAdminQrAlt: 'WeChat assistant QR code',
        contactPending: (socialMissing, emailMissing) => {
          const items = [];
          if (socialMissing) items.push('some social links');
          if (emailMissing) items.push('email');
          return items.length ? `Pending: ${items.join(' and ')}.` : '';
        },
        recordedAt: (date) => `Recorded ${date}`,
        viewNow: 'Explore',
        comingSoon: 'Coming soon',
        writingEmpty: 'Public fiction notes are being organized.',
        mediaEmpty: 'Media showcase is being organized.',
      }
    : {
        dialogue1: '往下翻，看看我的独立开发项目。',
        dialogue2: '打开作品集，还能看到我的自媒体和小说创作记录。',
        deskReset: '桌面已复位。',
        itemReturned: '物件已归位。',
        tickerPlay: '继续滚动消息',
        tickerPause: '暂停滚动消息',
        myRole: (text) => `我的工作：${text}`,
        openProject: '体验项目',
        projectCount: (n) => `${n} 个项目`,
        expandDevNote: '展开开发便签',
        collapseDevNote: '收起开发便签',
        moveNote: (title) => `移动便签：${title}`,
        viewProject: '查看项目',
        projectTitleSuffix: (title) => `${title}｜徐塔迪`,
        projectNotFound: '项目未找到',
        qrHelp: (app) => `打开${app}扫一扫。用手机浏览时，可以先保存二维码，再从相册扫码。`,
        qrAlt: (name) => `${name}关注二维码`,
        wechatSubject: '网站入群申请',
        wechatBody: '你好，我想加入网站的微信群。谢谢！',
        wechatUnavailable: '入群邀请暂未开放。',
        wechatAdminHeading: '联系小助理',
        wechatGroupHeading: '加入微信群',
        wechatGroupQrAlt: '微信群二维码',
        wechatAdminQrAlt: '微信小助理二维码',
        contactPending: (socialMissing, emailMissing) => {
          const items = [];
          if (socialMissing) items.push('部分社媒入口');
          if (emailMissing) items.push('邮箱');
          return items.length ? `${items.join('与')}待补充。` : '';
        },
        recordedAt: (date) => `记录于 ${date}`,
        viewNow: '立即查看',
        comingSoon: '整理中',
        writingEmpty: '可公开的小说创作记录正在整理。',
        mediaEmpty: '自媒体资料正在整理。',
      };

  for (const link of document.querySelectorAll('.lang-switch[data-preserve-query]')) {
    if (location.search) {
      const target = new URL(link.getAttribute('href'), document.baseURI);
      target.search = location.search;
      link.href = target.pathname + target.search + target.hash;
    }
  }
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = window.matchMedia('(max-width: 760px)');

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

  const guide = document.querySelector('#guide');
  const guideTapCue = guide?.querySelector('.desk-tap-cue');
  const dialogue = document.querySelector('[data-dialogue]');
  const dialogueBox = dialogue?.closest('.desk-dialogue');
  const reset = document.querySelector('#reset-desk');
  const dots = [...document.querySelectorAll('[data-line]')];

  function restartGuideTapCue() {
    if (!guideTapCue) return;
    guide.setAttribute('data-tap-cue', '');
    for (const animation of guideTapCue.getAnimations?.({ subtree: true }) ?? []) {
      animation.currentTime = 0;
    }
  }

  if (guide && dialogueBox) {
    const fallbackLines = [
      dialogue.textContent.trim(),
      ui.dialogue1,
      ui.dialogue2,
    ];
    const lines = fallbackLines.map((line, index) => content.dialogue?.[index] || line);
    guide.setAttribute('data-tap-cue', '');
    window.addEventListener('pageshow', (event) => {
      if (event.persisted && !dialogueBox.hidden) restartGuideTapCue();
    });

    let currentLine = 0;
    let guideClicks = 0;
    let lineMotion;
    let guideHop;

    function showLine(index) {
      if (!lines[index]) return;
      const changed = index !== currentLine;
      currentLine = index;
      dialogue.textContent = lines[index];
      lineMotion?.cancel();
      if (changed && !reducedMotion.matches && dialogue.animate) {
        lineMotion = dialogue.animate([
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ], { duration: 260, easing: 'cubic-bezier(.22, 1, .36, 1)' });
        const guidePicture = guide.querySelector('.desk-object-picture');
        guideHop?.cancel();
        guideHop = guidePicture?.animate?.([
          { transform: 'none' },
          { transform: 'translateY(-5px) scale(1.06, .95)', offset: .35 },
          { transform: 'translateY(1px) scale(.98, 1.03)', offset: .72 },
          { transform: 'none' },
        ], { duration: 300, easing: 'ease-out' });
      }
      for (const dot of dots) {
        dot.setAttribute('aria-pressed', String(Number(dot.dataset.line) === index));
      }
    }

    guide.addEventListener('click', () => {
      if (dialogueBox.hidden) return;
      guide.removeAttribute('data-tap-cue');
      guideClicks += 1;
      if (guideClicks === lines.length) {
        lineMotion?.cancel();
        dialogueBox.hidden = true;
        return;
      }
      showLine((currentLine + 1) % lines.length);
    });
    reset?.addEventListener('click', () => {
      guideClicks = 0;
      dialogueBox.hidden = false;
      showLine(0);
      restartGuideTapCue();
    });
    for (const dot of dots) {
      dot.addEventListener('click', () => showLine(Number(dot.dataset.line)));
    }
    showLine(0);
  }

  const stage = document.querySelector('#desk-stage');

  function waitForDeskArt(images, onReady, onSkip) {
    const pictures = [...new Map(images.map(image => [image.src, image])).values()];
    const root = document.documentElement;
    const loader = document.querySelector('[data-desk-loader]');
    if (!root.dataset.deskIntro || !loader) {
      const ready = () => {
        clearTimeout(timeout);
        onReady();
      };
      const timeout = setTimeout(ready, 1100);
      Promise.allSettled(pictures.map(image => image.decode?.())).then(ready);
      return () => clearTimeout(timeout);
    }

    const pieces = [...loader.querySelectorAll('[data-loader-piece]')];
    const label = loader.querySelector('[data-loader-percent]');
    const track = loader.querySelector('[role="progressbar"]');
    const listeners = new AbortController();
    const started = performance.now();
    const pieceTime = 480;
    const minimum = pieces.length * pieceTime - 40;
    const deadline = minimum + 1200;
    let readyPictures = 0;
    let active = 0;
    let percent = 0;
    let timer;

    function stop() {
      clearTimeout(timer);
      listeners.abort();
      delete root.dataset.deskIntro;
    }

    function revealDesk() {
      listeners.abort();
      root.dataset.deskIntro = 'exiting';
      onReady();
      timer = setTimeout(stop, 200);
    }

    function tick() {
      const elapsed = performance.now() - started;
      const complete = elapsed >= deadline || (elapsed >= minimum && readyPictures === pictures.length);
      const next = complete ? 100 : Math.floor(78 * Math.min(1, elapsed / minimum) + 21 * readyPictures / pictures.length);
      if (next !== percent) {
        percent = next;
        label.textContent = `${percent}%`;
        track.setAttribute('aria-valuenow', String(percent));
        track.style.setProperty('--desk-progress', `${percent}%`);
      }
      if (complete) {
        timer = setTimeout(revealDesk, 100);
        return;
      }
      const current = Math.floor(elapsed / pieceTime) % pieces.length;
      if (current !== active) {
        pieces[active].removeAttribute('data-show');
        pieces[current].setAttribute('data-show', '');
        active = current;
      }
      timer = setTimeout(tick, 32);
    }

    for (const picture of pictures) {
      Promise.resolve(picture.decode?.()).catch(() => {}).then(() => readyPictures++);
    }
    const options = { signal: listeners.signal };
    window.addEventListener('scroll', () => { if (scrollY > 8) onSkip(); }, { ...options, passive: true });
    window.addEventListener('hashchange', onSkip, options);
    document.addEventListener('focusin', onSkip, options);
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') onSkip(); }, options);
    loader.style.setProperty('--desk-piece-time', `${pieceTime}ms`);
    root.dataset.deskIntro = 'playing';
    tick();
    return stop;
  }

  if (stage) {
    const objects = [...stage.querySelectorAll('[data-drag]')];
    const positions = new Map(objects.map((object) => [object, { x: 0, y: 0, px: 0, py: 0 }]));
    const status = document.querySelector('#desk-status');
    const fromHistory = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
    const firstDeskView = !fromHistory && scrollY < 8 && (!location.hash || location.hash === '#top');
    if (!firstDeskView || reducedMotion.matches || !stage.animate) delete document.documentElement.dataset.deskIntro;
    let gesture;
    let clickAfterDrag;
    let dragLayer = 0;
    let canShowDragCue = firstDeskView;
    let cueStart;
    let cueEnd;

    function dismissDragCue() {
      canShowDragCue = false;
      clearTimeout(cueStart);
      clearTimeout(cueEnd);
      stage.removeAttribute('data-drag-cue');
    }

    function scheduleDragCue(delay) {
      if (!canShowDragCue) return;
      cueStart = setTimeout(() => {
        stage.setAttribute('data-drag-cue', '');
        cueEnd = setTimeout(dismissDragCue, 3000);
      }, delay);
    }

    function raiseObject(object) {
      object.style.setProperty('--drag-layer', String(++dragLayer));
    }

    function moveObject(object, x, y) {
      const position = positions.get(object);
      const bounds = stage.getBoundingClientRect();
      const rect = object.getBoundingClientRect();
      if (!bounds.width || !bounds.height || !rect.width || !rect.height) return;

      // Keep a grab area inside the stage, including for oversized props on small screens.
      const visibleWidth = Math.min(bounds.width, rect.width, Math.max(44, rect.width / 3));
      const visibleHeight = Math.min(bounds.height, rect.height, Math.max(44, rect.height / 3));
      const minX = bounds.left - rect.right + position.px + visibleWidth;
      const minY = bounds.top - rect.bottom + position.py + visibleHeight;
      const maxX = bounds.right - rect.left + position.px - visibleWidth;
      const maxY = bounds.bottom - rect.top + position.py - visibleHeight;

      position.px = clamp(x * bounds.width, minX, maxX);
      position.py = clamp(y * bounds.height, minY, maxY);
      position.x = position.px / bounds.width;
      position.y = position.py / bounds.height;
      object.style.setProperty('--drag-x', `${position.px}px`);
      object.style.setProperty('--drag-y', `${position.py}px`);
      if (object === guide) stage.toggleAttribute('data-guide-moved', position.px !== 0 || position.py !== 0);
    }

    const resetAnimations = new Map();

    function cancelReset(object) {
      resetAnimations.get(object)?.cancel();
      resetAnimations.delete(object);
    }

    function restoreObject(object) {
      cancelReset(object);
      positions.set(object, { x: 0, y: 0, px: 0, py: 0 });
      object.style.removeProperty('--drag-x');
      object.style.removeProperty('--drag-y');
      object.style.removeProperty('--drag-layer');
      if (object === guide) stage.removeAttribute('data-guide-moved');
    }

    function finishDrag(event) {
      if (!gesture || (event && event.pointerId !== gesture.pointerId)) return;
      const { object, pointerId, moved } = gesture;
      gesture = undefined;
      if (moved && event?.type !== 'pointercancel') clickAfterDrag = object;
      object.removeAttribute('data-dragging');
      if (object.hasPointerCapture(pointerId)) object.releasePointerCapture(pointerId);
    }

    function resetDesk() {
      finishDrag();
      const displaced = [];
      for (const object of objects) {
        const pos = positions.get(object);
        if (pos && (pos.px !== 0 || pos.py !== 0)) {
          displaced.push({ object, px: pos.px, py: pos.py });
        }
        restoreObject(object);
      }
      if (!reducedMotion.matches && stage.animate && displaced.length) {
        displaced.forEach(({ object, px, py }, index) => {
          const anim = object.animate([
            { transform: `translate(${px}px, ${py}px)` },
            { transform: 'translate(0px, 0px)' },
          ], {
            duration: 460,
            delay: index * 24,
            easing: 'cubic-bezier(.34, 1.38, .64, 1)',
            fill: 'backwards',
          });
          resetAnimations.set(object, anim);
          anim.addEventListener('finish', () => resetAnimations.delete(object), { once: true });
          anim.addEventListener('cancel', () => resetAnimations.delete(object), { once: true });
        });
      }
      dragLayer = 0;
      if (status) status.textContent = ui.deskReset;
    }

    const directions = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    };

    for (const object of objects) {
      object.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || event.button !== 0 || gesture) return;
        cancelReset(object);
        const position = positions.get(object);
        gesture = {
          object, pointerId: event.pointerId, x: event.clientX, y: event.clientY,
          startX: position.x, startY: position.y, moved: false,
        };
        object.setPointerCapture(event.pointerId);
      });

      object.addEventListener('dragstart', (event) => event.preventDefault());
      object.addEventListener('lostpointercapture', finishDrag);

      object.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          finishDrag();
          restoreObject(object);
          if (status) status.textContent = ui.itemReturned;
          return;
        }

        const direction = directions[event.key];
        if (!direction) return;
        const bounds = stage.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        event.preventDefault();
        cancelReset(object);
        dismissDragCue();
        raiseObject(object);
        const step = event.shiftKey ? 36 : 12;
        const position = positions.get(object);
        moveObject(object, position.x + step * direction[0] / bounds.width,
          position.y + step * direction[1] / bounds.height);
        if (status) status.textContent = '';
      });
    }

    stage.addEventListener('pointermove', (event) => {
      if (!gesture || gesture.pointerId !== event.pointerId) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (!gesture.moved && Math.hypot(dx, dy) < 4) return;
      const bounds = stage.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      if (!gesture.moved) {
        gesture.moved = true;
        dismissDragCue();
        raiseObject(gesture.object);
        gesture.object.setAttribute('data-dragging', '');
        if (status) status.textContent = '';
      }
      moveObject(gesture.object, gesture.startX + dx / bounds.width,
        gesture.startY + dy / bounds.height);
    });

    stage.addEventListener('pointerup', finishDrag);
    stage.addEventListener('pointercancel', finishDrag);
    window.addEventListener('blur', () => finishDrag());

    // Pointer capture can deliver a click to the dragged button after release.
    // A new press or a keyboard activation must still work normally.
    stage.addEventListener('pointerdown', () => { clickAfterDrag = undefined; }, true);
    stage.addEventListener('click', (event) => {
      if (event.detail === 0 || !clickAfterDrag?.contains(event.target)) return;
      clickAfterDrag = undefined;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
    reset?.addEventListener('click', resetDesk);

    if (firstDeskView) {
      window.addEventListener('scroll', dismissDragCue, { passive: true, once: true });
      reset?.addEventListener('click', dismissDragCue, { once: true });
    }

    if (firstDeskView && !reducedMotion.matches && stage.animate) {
      const entrance = new Map();
      const speech = stage.querySelector('.desk-dialogue');
      const firstDelay = 65;
      const interval = narrow.matches ? 35 : 43;
      const duration = narrow.matches ? 590 : 690;
      const drop = clamp(stage.clientHeight * .31, 150, narrow.matches ? 205 : 310);

      function animateEntrance(owner, target, frames, delay, length) {
        const animation = target.animate(frames, { delay, duration: length, fill: 'backwards' });
        entrance.set(owner, animation);
        animation.addEventListener('finish', () => entrance.delete(owner), { once: true });
      }

      function dropDesk() {
        if (!stage.hasAttribute('data-desk-loading')) return;
        stage.removeAttribute('data-desk-loading');
        for (const [index, object] of objects.entries()) {
          const picture = object.querySelector('.desk-object-picture');
          const direction = index % 2 ? 1 : -1;
          const drift = direction * (narrow.matches ? 12 : 26);
          const tilt = direction * (5 + index % 3 * 2);
          animateEntrance(object, picture, [
            { opacity: 0, transform: `translate(${drift}px, ${-drop}px) rotate(${tilt}deg)` },
            { opacity: 1, transform: `translate(${drift * .78}px, ${-drop * .79}px) rotate(${tilt * .8}deg)`,
              offset: .2, easing: 'cubic-bezier(.36,.04,.78,.68)' },
            { opacity: 1, transform: `translateY(4px) rotate(${-direction}deg)`,
              offset: .72, easing: 'ease-out' },
            { transform: 'translateY(-5px) rotate(0deg)', offset: .86, easing: 'ease-in-out' },
            { opacity: 1, transform: 'none' },
          ], firstDelay + index * interval, duration);
        }
        const lastDelay = firstDelay + (objects.length - 1) * interval;
        animateEntrance(speech, speech, [
          { opacity: 0, transform: 'translateY(-14px)', easing: 'ease-out' },
          { opacity: 1, transform: 'none' },
        ], lastDelay + duration * .7, 310);
        scheduleDragCue(lastDelay + duration + 150);
      }

      stage.setAttribute('data-desk-loading', '');
      const images = [...stage.querySelectorAll('.desk-object-picture img')];
      const stopWaiting = waitForDeskArt(images, dropDesk, settleDesk);

      function settleTarget(target) {
        const owner = target?.closest('[data-drag], .desk-dialogue');
        if (owner && stage.hasAttribute('data-desk-loading')) settleDesk();
        entrance.get(owner)?.cancel();
        entrance.delete(owner);
      }

      function settleDesk() {
        stopWaiting();
        stage.removeAttribute('data-desk-loading');
        for (const animation of entrance.values()) animation.cancel();
        entrance.clear();
      }

      stage.addEventListener('pointerdown', (event) => settleTarget(event.target), true);
      stage.addEventListener('focus', (event) => settleTarget(event.target), true);
      settleTarget(document.activeElement);
      reset?.addEventListener('click', settleDesk, { once: true });
      window.addEventListener('pagehide', settleDesk, { once: true });
      reducedMotion.addEventListener('change', settleDesk, { once: true });
    } else if (firstDeskView) {
      scheduleDragCue(740);
    }

    function refit() {
      finishDrag();
      for (const [object, position] of positions) {
        if (position.x || position.y) moveObject(object, position.x, position.y);
      }
    }

    if ('ResizeObserver' in window) {
      new ResizeObserver(refit).observe(stage);
    } else {
      window.addEventListener('resize', refit);
    }
  }

  const works = document.querySelector('#works');
  const scene = works?.closest('.desk-scene');
  if (stage && scene) {
    const about = document.querySelector('#about');
    const aboutNote = about.querySelector('.about-note');
    const aboutTitle = aboutNote.querySelector('h2');
    const aboutRows = [...aboutNote.querySelectorAll('.about-copy p')];
    const engineering = works.querySelector('.work-exhibit--engineering');
    const exhibits = [...works.querySelectorAll('[data-work-exhibit]')];
    const pencilSlot = works.querySelector('.works-pencil-slot');
    const trail = scene.querySelector('.pencil-trail-line');
    const arrow = scene.querySelector('.pencil-trail-arrow');
    let pencil;
    let entryFrame = 0;
    let lastStepTime = 0;
    let pendingSnap = false;

    const stickers = [...about.querySelectorAll('[data-about-sticker]')];
    const stickerPositions = new Map();
    const stickerDirections = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    };
    let stickerDrag;
    let stickerLayer = 3;

    function moveSticker(sticker, x, y) {
      const minX = 6 - sticker.offsetLeft;
      const maxDeltaX = Math.max(minX, about.clientWidth - sticker.offsetWidth - 6 - sticker.offsetLeft);
      const minY = 4 - sticker.offsetTop;
      const maxDeltaY = Math.max(minY, about.clientHeight - sticker.offsetHeight - 4 - sticker.offsetTop);
      const clampedX = clamp(x, minX, maxDeltaX);
      const clampedY = clamp(y, minY, maxDeltaY);
      sticker.style.setProperty('--drag-x', `${clampedX}px`);
      sticker.style.setProperty('--drag-y', `${clampedY}px`);
      stickerPositions.set(sticker, { x: clampedX, y: clampedY });
    }

    function positionAboutStickers() {
      if (!stickers.length) return;
      const aboutWidth = about.clientWidth;
      const noteRight = aboutNote.offsetLeft + aboutNote.offsetWidth;
      const noteBottom = aboutNote.offsetTop + aboutNote.offsetHeight;
      const rightSpace = aboutWidth - noteRight;
      for (const sticker of stickers) {
        const sw = sticker.offsetWidth || 120;
        const sh = sticker.offsetHeight || 56;
        let x;
        let y;
        if (rightSpace >= sw + 28) {
          const gap = clamp(rightSpace * .09, 18, 34);
          x = Math.min(aboutWidth - sw - 12, noteRight + gap);
          y = Math.max(aboutNote.offsetTop + 40, noteBottom - sh * .68);
        } else {
          x = Math.max(12, Math.min(aboutWidth - sw - 12, noteRight - sw + 4));
          y = noteBottom + 8;
        }
        sticker.style.setProperty('--sticker-x', `${Math.round(x)}px`);
        sticker.style.setProperty('--sticker-y', `${Math.round(y)}px`);
        const pos = stickerPositions.get(sticker);
        if (pos && (pos.x || pos.y)) moveSticker(sticker, pos.x, pos.y);
      }
    }

    function restoreSticker(sticker, animate = true) {
      const pos = stickerPositions.get(sticker);
      if (animate && !reducedMotion.matches && pos && (pos.x || pos.y)) {
        sticker.setAttribute('data-sticker-returning', '');
        window.setTimeout(() => sticker.removeAttribute('data-sticker-returning'), 430);
      }
      sticker.style.setProperty('--drag-x', '0px');
      sticker.style.setProperty('--drag-y', '0px');
      sticker.style.removeProperty('--drag-layer');
      stickerPositions.set(sticker, { x: 0, y: 0 });
    }

    function finishStickerDrag(event) {
      if (!stickerDrag || (event && stickerDrag.pointerId !== event.pointerId)) return;
      const { sticker, pointerId } = stickerDrag;
      stickerDrag = undefined;
      sticker.removeAttribute('data-dragging');
      if (sticker.hasPointerCapture(pointerId)) sticker.releasePointerCapture(pointerId);
    }

    function resetAboutStickers() {
      finishStickerDrag();
      for (const sticker of stickers) restoreSticker(sticker, true);
      stickerLayer = 3;
    }

    for (const sticker of stickers) {
      stickerPositions.set(sticker, { x: 0, y: 0 });
      sticker.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || event.button !== 0 || stickerDrag) return;
        sticker.removeAttribute('data-sticker-returning');
        const pos = stickerPositions.get(sticker) ?? { x: 0, y: 0 };
        stickerDrag = {
          sticker, pointerId: event.pointerId, startX: pos.x, startY: pos.y,
          clientX: event.clientX, clientY: event.clientY, moved: false,
        };
        sticker.setPointerCapture(event.pointerId);
      });
      sticker.addEventListener('dragstart', (event) => event.preventDefault());
      sticker.addEventListener('lostpointercapture', finishStickerDrag);
      sticker.addEventListener('dblclick', () => {
        const pos = stickerPositions.get(sticker);
        if (pos && (pos.x || pos.y)) {
          restoreSticker(sticker, true);
          if (status) status.textContent = ui.itemReturned;
        }
      });
      sticker.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          finishStickerDrag();
          restoreSticker(sticker, true);
          if (status) status.textContent = ui.itemReturned;
          return;
        }
        const dir = stickerDirections[event.key];
        if (!dir) return;
        event.preventDefault();
        sticker.style.setProperty('--drag-layer', String(++stickerLayer));
        const step = event.shiftKey ? 36 : 12;
        const pos = stickerPositions.get(sticker) ?? { x: 0, y: 0 };
        moveSticker(sticker, pos.x + step * dir[0], pos.y + step * dir[1]);
      });
    }

    if (stickers.length) {
      about.addEventListener('pointermove', (event) => {
        if (!stickerDrag || stickerDrag.pointerId !== event.pointerId) return;
        const dx = event.clientX - stickerDrag.clientX;
        const dy = event.clientY - stickerDrag.clientY;
        if (!stickerDrag.moved && Math.hypot(dx, dy) < 4) return;
        if (!stickerDrag.moved) {
          stickerDrag.moved = true;
          stickerDrag.sticker.style.setProperty('--drag-layer', String(++stickerLayer));
          stickerDrag.sticker.setAttribute('data-dragging', '');
        }
        moveSticker(stickerDrag.sticker, stickerDrag.startX + dx, stickerDrag.startY + dy);
      });
      about.addEventListener('pointerup', finishStickerDrag);
      about.addEventListener('pointercancel', finishStickerDrag);
      window.addEventListener('blur', () => finishStickerDrag());
      reset?.addEventListener('click', resetAboutStickers);
    }
    const smooth = {
      deskDrift: 0,
      deskRetreat: 0,
      deskProps: 1,
      journalArrival: 0,
      journalTurn: 0,
      cardsArrival: 0,
      worksReveal: 1,
      pencil: 0,
    };
    let smoothReady = false;

    function easeBetween(start, end, value) {
      const t = clamp((value - start) / (end - start), 0, 1);
      return t * t * (3 - 2 * t);
    }

    for (const exhibit of exhibits) {
      exhibit.addEventListener('focusin', () => {
        if (!reducedMotion.matches) exhibit.dataset.entryMotion = 'complete';
      });
    }

    function revealNearCenter(bounds, viewportHeight) {
      const distance = Math.abs((bounds.top + bounds.bottom - viewportHeight) / 2);
      // Allow taller content to stay fully readable while it passes through the center.
      const settledRange = viewportHeight * .105 + Math.max(0, (bounds.height - viewportHeight) / 2);
      const progress = 1 - clamp((distance - settledRange) / (viewportHeight * .44), 0, 1);
      return progress ** 1.6;
    }

    function measurePencil(aboutBounds, deskBounds) {
      positionAboutStickers();
      const origin = scene.getBoundingClientRect();
      const slot = pencilSlot.getBoundingClientRect();
      // The drawing starts at the tip of the link's resting illustration.
      const x = slot.left - origin.left + slot.width * .06;
      const y = slot.top - origin.top + slot.height * .5;
      const noteRight = aboutBounds.left - origin.left + aboutNote.offsetLeft + aboutNote.offsetWidth;
      const noteTop = aboutBounds.top - origin.top + aboutNote.offsetTop;
      const outside = x - noteRight > 34;
      const endX = outside ? noteRight + 12 : Math.min(noteRight - 19, x - 24);
      const endY = noteTop + (outside ? 54 : 19);
      const bendX = Math.max(x, Math.min(x + clamp(origin.width * .066, 23, 88), origin.width - slot.width * .88 - 7));
      const bendY = y + (endY - y) * .76;
      trail.setAttribute('d', `M${x} ${y} C${bendX} ${y + (endY - y) * .28} ${bendX} ${bendY} ${endX} ${endY}`);

      const direction = Math.atan2(endY - bendY, endX - bendX);
      const arrowSize = outside ? 15 : 11;
      const tail = angle => `${endX - arrowSize * Math.cos(angle)} ${endY - arrowSize * Math.sin(angle)}`;
      arrow.setAttribute('d', `M${tail(direction - .56)} L${endX} ${endY} L${tail(direction + .51)}`);
      return { x, y, fromDeskTop: slot.top + slot.height * .5 - deskBounds.top,
        length: trail.getTotalLength(), progress: -1 };
    }

    function drawPencil(progress) {
      if (pencil.progress === progress) return;
      pencil.progress = progress;
      const point = trail.getPointAtLength(progress * pencil.length);
      const style = pencilSlot.style;
      const fade = easeBetween(.81, 1, progress);
      style.setProperty('--pencil-x', `${point.x - pencil.x}px`);
      style.setProperty('--pencil-y', `${point.y - pencil.y}px`);
      style.setProperty('--pencil-tilt', `${-23 - 9 * Math.sin(progress * Math.PI)}deg`);
      style.setProperty('--pencil-cue', 1 - easeBetween(0, .09, progress));
      style.setProperty('--pencil-opacity', 1 - fade);
      pencilSlot.toggleAttribute('data-pencil-drawn', fade >= .98);
      scene.style.setProperty('--pencil-dash', 1 - progress);
      scene.style.setProperty('--pencil-arrow', .76 * easeBetween(.89, 1, progress));
      scene.style.setProperty('--pencil-ink', .88 - .25 * fade);
      scene.style.setProperty('--journal-at-about', 1 - .54 * easeBetween(.49, 1, progress));

      // Keep the paper opening and ink tied to the same progress as the pencil tip.
      const open = easeBetween(.57, .93, progress);
      aboutNote.style.setProperty('--about-open', open);
      aboutNote.style.setProperty('--about-paper', .9 * easeBetween(.52, .67, progress) + .1 * open);
      aboutTitle.style.setProperty('--about-ink', easeBetween(.735, .822, progress));
      aboutRows.forEach((row, index) => {
        const start = .79 + .115 * index / Math.max(1, aboutRows.length - 1);
        row.style.setProperty('--about-ink', easeBetween(start, start + .087, progress));
      });
      aboutNote.style.setProperty('--about-highlight', easeBetween(.90, 1, progress));
      const pen = easeBetween(.66, .98, progress);
      for (const sticker of stickers) {
        sticker.style.setProperty('--about-pen', pen.toFixed(4));
        sticker.toggleAttribute('data-sticker-hidden', pen < .25);
      }
    }

    function applyScrollVisuals() {
      scene.style.setProperty('--desk-drift', smooth.deskDrift.toFixed(4));
      scene.style.setProperty('--desk-retreat', smooth.deskRetreat.toFixed(4));
      scene.style.setProperty('--desk-props', smooth.deskProps.toFixed(4));
      scene.toggleAttribute('data-desk-quiet', smooth.deskRetreat >= .98);
      scene.toggleAttribute('data-desk-empty', smooth.deskProps <= .025);
      works.style.setProperty('--journal-arrival', smooth.journalArrival.toFixed(4));
      works.style.setProperty('--journal-turn', smooth.journalTurn.toFixed(4));
      works.style.setProperty('--cards-arrival', smooth.cardsArrival.toFixed(4));
      works.style.setProperty('--works-reveal', smooth.worksReveal.toFixed(3));
      works.toggleAttribute('data-cards-away', smooth.cardsArrival <= .03);
      drawPencil(smooth.pencil);
    }

    function checkScrollEntry(now = performance.now()) {
      entryFrame = 0;
      const height = window.innerHeight;
      const deskBounds = stage.getBoundingClientRect();
      const workBounds = engineering.getBoundingClientRect();
      const aboutBounds = about.getBoundingClientRect();
      const secondaryBounds = exhibits.map(exhibit => exhibit.getBoundingClientRect());
      const travel = 1 - deskBounds.bottom / deskBounds.height;
      pencil ??= measurePencil(aboutBounds, deskBounds);
      const pencilInView = pencil.fromDeskTop + deskBounds.top;

      const targets = {
        deskDrift: easeBetween(.12, .8, travel),
        deskRetreat: easeBetween(.055, .46, travel),
        deskProps: 1 - easeBetween(.35, 1.035, travel),
        journalArrival: easeBetween(.12, .41, travel),
        journalTurn: easeBetween(.13, .79, travel),
        cardsArrival: easeBetween(.30, .63, travel),
        worksReveal: revealNearCenter(workBounds, height),
        pencil: easeBetween(0, height * .54, height * .84 - pencilInView),
      };

      const snap = pendingSnap || !smoothReady || reducedMotion.matches;
      pendingSnap = false;
      smoothReady = true;
      const dt = lastStepTime ? Math.min(48, Math.max(4, now - lastStepTime)) : 16.67;
      lastStepTime = now;
      const factor = snap ? 1 : 1 - Math.pow(1 - 0.14, dt / 16.67);

      let moving = false;
      for (const key of Object.keys(targets)) {
        const diff = targets[key] - smooth[key];
        if (snap || Math.abs(diff) < 0.0008) {
          smooth[key] = targets[key];
        } else {
          smooth[key] += diff * factor;
          moving = true;
        }
      }

      applyScrollVisuals();

      for (const [index, exhibit] of exhibits.entries()) {
        const bounds = secondaryBounds[index];
        const visible = Math.min(bounds.bottom, height) - Math.max(bounds.top, 0);
        if (travel < .29 || visible <= Math.min(22, bounds.height * .04)) {
          exhibit.dataset.entryMotion = 'waiting';
        } else if (exhibit.dataset.entryMotion === 'waiting' &&
          visible >= Math.min(bounds.height * .22, height * .2)) {
          exhibit.dataset.entryMotion = 'playing';
        }
      }

      if (moving && !reducedMotion.matches) {
        entryFrame = window.requestAnimationFrame(checkScrollEntry);
      } else {
        lastStepTime = 0;
      }
    }

    function queueEntryCheck(snap = false) {
      if (snap) pendingSnap = true;
      if (!entryFrame && !reducedMotion.matches) {
        entryFrame = window.requestAnimationFrame(checkScrollEntry);
      }
    }

    function queueLayoutCheck() {
      pencil = undefined;
      positionAboutStickers();
      queueEntryCheck(true);
    }

    window.addEventListener('scroll', () => queueEntryCheck(false), { passive: true });
    window.addEventListener('resize', queueLayoutCheck);
    window.addEventListener('pageshow', queueLayoutCheck);
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(queueLayoutCheck);
      for (const element of [stage, works, aboutNote]) observer.observe(element);
    }

    function syncMotionPreference() {
      scene.toggleAttribute('data-desk-motion', !reducedMotion.matches);
      if (!reducedMotion.matches) {
        for (const exhibit of exhibits) exhibit.dataset.entryMotion = 'waiting';
        positionAboutStickers();
        pencil = undefined;
        queueEntryCheck(true);
        return;
      }
      window.cancelAnimationFrame(entryFrame);
      entryFrame = 0;
      lastStepTime = 0;
      for (const exhibit of exhibits) delete exhibit.dataset.entryMotion;
      for (const sticker of stickers) {
        sticker.style.removeProperty('--about-pen');
        sticker.removeAttribute('data-sticker-hidden');
      }
      positionAboutStickers();
    }
    reducedMotion.addEventListener('change', syncMotionPreference);
    syncMotionPreference();
  }

  function webAddress(value, allowRelative = false) {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      const url = allowRelative ? new URL(value, rootBase) : new URL(value);
      if (url.protocol === 'http:' || url.protocol === 'https:') return url;
      if (allowRelative && url.protocol === 'file:' && document.location.protocol === 'file:') return url;
    } catch {
      // An empty or invalid address stays unavailable.
    }
    return null;
  }

  function linkAvailable(element, href, external = false, isIdentityLink = false) {
    let link = element;
    if (element.tagName !== 'A') {
      link = document.createElement('a');
      for (const attribute of element.attributes) link.setAttribute(attribute.name, attribute.value);
      link.append(...element.childNodes);
      element.replaceWith(link);
    }
    link.href = href;
    link.hidden = false;
    if (external) {
      link.target = '_blank';
      const rel = new Set((link.getAttribute('rel') || '').split(/\s+/).filter(Boolean));
      rel.add('noopener');
      rel.add('noreferrer');
      if (isIdentityLink) rel.add('me');
      link.rel = [...rel].join(' ');
    }
  }

  const engineering = content.works?.engineering;
  const projects = (engineering?.items ?? []).filter((item) => item?.id && item.title);
  const projectAddress = (project) => `./project.html?id=${encodeURIComponent(project.id)}`;

  function projectImage(source, className) {
    const address = webAddress(typeof source === 'string' ? source : source?.src, true);
    if (!address) return null;
    const image = document.createElement('img');
    if (className) image.className = className;
    image.src = address.href;
    image.alt = source?.alt ?? '';
    image.loading = 'lazy';
    image.decoding = 'async';
    if (source?.width && source?.height) {
      image.width = source.width;
      image.height = source.height;
    }
    return image;
  }

  function renderFeaturedProject(project) {
    const card = document.createElement('a');
    card.className = 'work-card';
    card.href = projectAddress(project);
    const thumbnail = projectImage(project.featuredImage || project.image, 'work-card-image');
    if (thumbnail) {
      const preview = document.createElement('span');
      preview.className = 'work-card-preview';
      preview.append(thumbnail);
      card.append(preview);
    }

    const copy = document.createElement('div');
    copy.className = 'work-card-copy';
    const title = document.createElement('h4');
    title.className = 'work-card-title';
    title.textContent = project.title;
    copy.append(title);
    for (const [value, className] of [[project.summary, 'work-card-summary'], [project.type, 'work-card-type']]) {
      if (!value) continue;
      const text = document.createElement('p');
      text.className = className;
      text.textContent = value;
      copy.append(text);
    }
    card.append(copy);
    return card;
  }

  const featuredList = document.querySelector('[data-featured-projects]');
  if (featuredList) {
    const featured = [...new Set(engineering?.featuredIds ?? [])]
      .map((id) => projects.find((project) => project.id === id))
      .filter(Boolean)
      .slice(0, 3);
    featuredList.append(...featured.map(renderFeaturedProject));
  }

  const ticker = document.querySelector('[data-footer-ticker]');
  const tickerItems = ticker?.querySelector('.ticker-items');
  if (ticker && tickerItems) {
    const viewport = ticker.querySelector('.ticker-window');
    const track = tickerItems.parentElement;
    const toggle = ticker.querySelector('.ticker-toggle');
    let copies = [];

    function measureTicker() {
      const width = [...tickerItems.children]
        .reduce((total, item) => total + item.getBoundingClientRect().width, 0);
      const looping = !reducedMotion.matches && width > 0 && viewport.clientWidth > 0;
      ticker.toggleAttribute('data-loop', looping);
      toggle.hidden = !looping;
      const repeat = looping ? Math.ceil(viewport.clientWidth / width) + 1 : 0;
      if (looping) {
        ticker.style.setProperty('--ticker-distance', `${width}px`);
        ticker.style.setProperty('--ticker-duration', `${width / 30}s`);
      }
      for (const copy of copies.splice(repeat)) copy.remove();
      while (copies.length < repeat) {
        const copy = tickerItems.cloneNode(true);
        copy.setAttribute('data-ticker-copy', '');
        copy.setAttribute('aria-hidden', 'true');
        for (const control of copy.querySelectorAll('a, button')) control.tabIndex = -1;
        copies.push(copy);
        track.append(copy);
      }
    }

    toggle.addEventListener('click', () => {
      const paused = ticker.toggleAttribute('data-paused');
      toggle.setAttribute('aria-label', paused ? ui.tickerPlay : ui.tickerPause);
    });
    viewport.addEventListener('mousedown', (event) => {
      if (event.target.closest('[data-ticker-copy]')) event.preventDefault();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        ticker.toggleAttribute('data-offscreen', !entry.isIntersecting);
      }).observe(ticker);
    }
    if ('ResizeObserver' in window) {
      const resize = new ResizeObserver(measureTicker);
      resize.observe(viewport);
      for (const item of tickerItems.children) resize.observe(item);
    } else {
      window.addEventListener('resize', measureTicker);
    }
    reducedMotion.addEventListener('change', measureTicker);
    measureTicker();
  }

  function renderProject(item) {
    const entry = document.createElement('article');
    entry.className = 'project-entry';
    const copy = document.createElement('div');
    copy.className = 'project-entry-copy';
    const title = document.createElement('h1');
    title.textContent = item.title;
    copy.append(title);

    const tags = [item.type, item.status].filter(Boolean);
    if (tags.length) {
      const metadata = document.createElement('p');
      metadata.className = 'project-tags';
      metadata.textContent = tags.join(' · ');
      copy.append(metadata);
    }

    if (item.description || item.summary) {
      const summary = document.createElement('p');
      summary.className = 'project-description';
      summary.textContent = item.description || item.summary;
      copy.append(summary);
    }
    if (item.contribution) {
      const contribution = document.createElement('p');
      contribution.textContent = ui.myRole(item.contribution);
      copy.append(contribution);
    }

    const url = webAddress(item.url, true);
    if (url) {
      const link = document.createElement('a');
      link.className = 'project-launch';
      link.textContent = item.linkLabel || ui.openProject;
      link.setAttribute('aria-label', `${link.textContent}：${item.title}`);
      linkAvailable(link, url.href, url.origin !== window.location.origin);
      copy.append(link);
    }

    entry.append(copy);
    const image = projectImage(item.image, 'project-screenshot');
    if (image) entry.append(image);

    return entry;
  }

  function renderProjectNote(project, index) {
    const note = document.createElement('li');
    note.className = 'paper-note project-note';
    note.dataset.color = ['yellow', 'blue', 'cream'][index % 3];
    const link = document.createElement('a');
    link.href = projectAddress(project);
    const title = document.createElement('h2');
    title.textContent = project.title;
    const type = document.createElement('p');
    type.className = 'note-signature';
    type.textContent = project.type ?? '';
    const summary = document.createElement('p');
    summary.textContent = project.summary ?? '';
    link.append(title, summary);
    if (type.textContent) link.append(type);
    note.append(link);
    return note;
  }

  function initProjectWall(board, wall, underlay) {
    const svgNamespace = 'http://www.w3.org/2000/svg';
    const colors = ['yellow', 'blue', 'cream'];
    const projectSketches = ['spark', 'fold', 'camera', 'pencil', 'book', 'sprout'];
    const noteDirections = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    };
    const notePositions = new Map();
    let packedWidth = 0;
    let layoutFrame = 0;
    let noteDrag;
    let noteLayer = 10;
    let suppressClickUntil = 0;

    const projectCount = document.querySelector('[data-project-count]');
    if (projectCount) {
      if (projects.length) {
        projectCount.textContent = ui.projectCount(projects.length);
        projectCount.hidden = false;
      } else {
        projectCount.hidden = true;
      }
    }

    const owner = document.querySelector('[data-owner-note]');
    const ownerBody = owner?.querySelector('#owner-note-content');
    const ownerToggle = owner?.querySelector('[data-owner-toggle]');
    if (owner && ownerBody && ownerToggle) {
      const compactWall = window.matchMedia('(max-width: 600px)');
      const ownerStorageKey = 'xutadi.projectsnote.collapsed';
      let ownerCollapsed;
      try {
        const saved = sessionStorage.getItem(ownerStorageKey);
        if (saved !== null) ownerCollapsed = saved === 'true';
      } catch {
        // The note works even when session storage is unavailable.
      }

      const syncOwnerNote = () => {
        const collapsed = ownerCollapsed ?? compactWall.matches;
        owner.toggleAttribute('data-collapsed', collapsed);
        ownerBody.inert = collapsed;
        ownerToggle.setAttribute('aria-expanded', String(!collapsed));
        ownerToggle.setAttribute('aria-label', collapsed ? ui.expandDevNote : ui.collapseDevNote);
      };

      ownerToggle.hidden = false;
      ownerToggle.addEventListener('click', () => {
        ownerCollapsed = !owner.hasAttribute('data-collapsed');
        syncOwnerNote();
        try {
          sessionStorage.setItem(ownerStorageKey, String(ownerCollapsed));
        } catch {
          // The toggle still applies for the current page.
        }
      });
      compactWall.addEventListener('change', syncOwnerNote);
      syncOwnerNote();
    }

    function noteIllustration(className, viewBox, symbol) {
      const illustration = document.createElementNS(svgNamespace, 'svg');
      const shape = document.createElementNS(svgNamespace, 'use');
      illustration.setAttribute('class', className);
      illustration.setAttribute('viewBox', viewBox);
      illustration.setAttribute('aria-hidden', 'true');
      shape.setAttribute('href', `#${symbol}`);
      illustration.append(shape);
      return illustration;
    }

    function makePaperAndGrip(color, labelText) {
      const edge = color === 'blue' || color === 'cream' ? 'folded' : 'worn';
      const paper = noteIllustration('guestbook-paper', '0 0 200 200', `wall-paper-${edge}`);
      paper.setAttribute('preserveAspectRatio', 'none');
      const pin = document.createElement('span');
      pin.className = 'guestbook-pin';
      pin.setAttribute('aria-hidden', 'true');
      const grip = document.createElement(labelText ? 'button' : 'span');
      grip.className = 'guestbook-note-grip';
      grip.append(pin);
      if (labelText) {
        grip.type = 'button';
        grip.setAttribute('aria-label', labelText);
        grip.setAttribute('aria-describedby', 'note-move-help');
      }
      return { paper, grip };
    }

    function renderProjectWallCard(project, index) {
      const item = document.createElement('li');
      item.className = 'guestbook-note project-wall-note';
      item.dataset.noteKey = `project:${project.id || index}`;
      const color = colors[index % colors.length];
      item.dataset.color = color;
      item.dataset.dateSide = 'right';

      const { paper, grip } = makePaperAndGrip(color, ui.moveNote(project.title));
      const link = document.createElement('a');
      link.className = 'project-wall-link';
      link.href = projectAddress(project);

      const title = document.createElement('h2');
      title.className = 'project-wall-title';
      title.textContent = project.title;
      link.append(title);

      if (project.summary) {
        const message = document.createElement('p');
        message.className = 'note-message';
        message.textContent = project.summary;
        link.append(message);
      }

      const sketchName = projectSketches[index % projectSketches.length];
      link.append(noteIllustration('guestbook-sketch', '0 0 88 64', `wall-ink-${sketchName}`));

      const footer = document.createElement('div');
      footer.className = 'guestbook-note-footer';
      if (project.type) {
        const signature = document.createElement('span');
        signature.className = 'guestbook-signature';
        signature.textContent = project.type;
        footer.append(signature);
      }
      const actionSticker = document.createElement('span');
      actionSticker.className = 'guestbook-date guestbook-date-sticker';
      actionSticker.textContent = ui.viewProject;
      footer.append(actionSticker);
      link.append(footer);

      item.append(paper, grip, link);
      return item;
    }

    function positionNote(note, x, y, layer) {
      const left = note.offsetLeft;
      const top = note.offsetTop;
      const minX = 9 - left;
      const maxX = board.clientWidth - left - note.offsetWidth - 9;
      const minY = 14 - top;
      const maxY = board.clientHeight - top - note.offsetHeight - 8;
      const clampedX = Math.max(minX, Math.min(maxX, x));
      const clampedY = Math.max(minY, Math.min(maxY, y));
      note.style.setProperty('--note-drag-x', `${clampedX}px`);
      note.style.setProperty('--note-drag-y', `${clampedY}px`);
      note.style.setProperty('--note-drag-layer', String(layer));
      note.setAttribute('data-note-moved', '');
      notePositions.set(note.dataset.noteKey, { x: clampedX, y: clampedY, layer });
    }

    function finishNoteDrag(event) {
      if (!noteDrag || (event && noteDrag.pointerId !== event.pointerId)) return;
      const { note, pointerId, moved } = noteDrag;
      noteDrag = undefined;
      if (moved) suppressClickUntil = performance.now() + 350;
      note.removeAttribute('data-note-dragging');
      if (note.hasPointerCapture(pointerId)) note.releasePointerCapture(pointerId);
    }

    board.addEventListener('dragstart', (event) => {
      if (event.target.closest('.guestbook-note')) event.preventDefault();
    });

    board.addEventListener('click', (event) => {
      if (performance.now() < suppressClickUntil) {
        suppressClickUntil = 0;
        event.preventDefault();
        event.stopPropagation();
      }
    }, { capture: true });

    board.addEventListener('pointerdown', (event) => {
      if (noteDrag || !event.isPrimary || event.button !== 0) return;
      const note = event.target.closest('.guestbook-note');
      if (!note || (event.pointerType === 'touch' && !event.target.closest('.guestbook-note-grip'))) return;
      const { x: startX = 0, y: startY = 0 } = notePositions.get(note.dataset.noteKey) ?? {};
      noteDrag = { note, startX, startY, pageX: event.pageX, pageY: event.pageY, pointerId: event.pointerId, moved: false };
    });

    window.addEventListener('pointermove', (event) => {
      if (!noteDrag || noteDrag.pointerId !== event.pointerId) return;
      const { note, startX, startY, pageX, pageY } = noteDrag;
      const dx = event.pageX - pageX;
      const dy = event.pageY - pageY;
      if (!noteDrag.moved) {
        if (Math.hypot(dx, dy) < 4) return;
        noteDrag.moved = true;
        noteDrag.layer = ++noteLayer;
        note.setAttribute('data-note-dragging', '');
        try {
          note.setPointerCapture(event.pointerId);
        } catch {
          // Fallback to window listeners when pointer capture is unavailable.
        }
      }
      positionNote(note, startX + dx, startY + dy, noteDrag.layer);
    });
    window.addEventListener('pointerup', finishNoteDrag);
    window.addEventListener('pointercancel', finishNoteDrag);
    board.addEventListener('lostpointercapture', finishNoteDrag);
    window.addEventListener('blur', () => finishNoteDrag());

    board.addEventListener('keydown', (event) => {
      if (!event.target.matches('.guestbook-note-grip')) return;
      const note = event.target.closest('.guestbook-note');
      const direction = noteDirections[event.key];
      if (event.key === 'Escape') {
        finishNoteDrag();
        notePositions.delete(note.dataset.noteKey);
        note.removeAttribute('data-note-moved');
        for (const property of ['--note-drag-x', '--note-drag-y', '--note-drag-layer']) {
          note.style.removeProperty(property);
        }
      } else if (direction) {
        const { x = 0, y = 0 } = notePositions.get(note.dataset.noteKey) ?? {};
        const step = event.shiftKey ? 36 : 12;
        positionNote(note, x + direction[0] * step, y + direction[1] * step, ++noteLayer);
      } else {
        return;
      }
      event.preventDefault();
      event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });

    function measureWall() {
      const width = wall.clientWidth;
      const gap = width >= 600 ? 30 : 20;
      const noteWidth = width >= 600
        ? Math.round(Math.min(264, Math.max(220, width * 0.185)))
        : Math.round(Math.min(256, width - 36));
      const insetX = width >= 900
        ? Math.min(84, Math.round(width * 0.06))
        : width >= 600
          ? 28
          : Math.max(18, Math.round((width - noteWidth) / 2));
      const columns = Math.max(1, Math.floor((width - insetX * 2 + gap) / (noteWidth + gap)));
      const usableHeight = Math.max(360, window.innerHeight - wall.getBoundingClientRect().top - window.scrollY - 24);
      return { width, insetX, columns, gap, noteWidth, usableHeight };
    }

    function arrangeWall({ width, insetX, columns, gap, noteWidth, usableHeight }) {
      if (!width) return;
      packedWidth = width;
      const stagger = [24, 52, 18, 44, 30];
      const edges = Array.from({ length: columns }, (_, index) => stagger[index % stagger.length]);
      wall.setAttribute('data-arranged', '');
      wall.style.setProperty('--wall-note-width', `${noteWidth}px`);

      const cards = [...wall.children];
      const heights = cards.map((card) => card.offsetHeight);
      let bottom = 0;
      for (const [index, card] of cards.entries()) {
        const column = index < columns ? index : edges.indexOf(Math.min(...edges));
        const top = edges[column];
        card.style.setProperty('--wall-note-left', `${insetX + column * (noteWidth + gap)}px`);
        card.style.setProperty('--wall-note-top', `${top}px`);
        const end = top + heights[index];
        edges[column] = end + gap;
        bottom = Math.max(bottom, end);
      }
      wall.style.setProperty('--wall-height', `${Math.max(bottom + 48, usableHeight)}px`);

      if (notePositions.size) {
        for (const note of board.querySelectorAll('[data-note-key]')) {
          const saved = notePositions.get(note.dataset.noteKey);
          if (saved) positionNote(note, saved.x, saved.y, saved.layer);
        }
      }
    }

    function showWall(forceRender = true) {
      const geometry = measureWall();
      if (forceRender || geometry.width !== packedWidth) {
        finishNoteDrag();
      }
      if (forceRender) {
        underlay.replaceChildren();
        wall.replaceChildren(...projects.map(renderProjectWallCard));
      }
      arrangeWall(geometry);
    }

    function queueWallLayout() {
      if (layoutFrame) return;
      layoutFrame = requestAnimationFrame(() => {
        layoutFrame = 0;
        showWall(false);
      });
    }

    window.addEventListener('resize', queueWallLayout);
    document.addEventListener('guestbook-lettering', queueWallLayout);
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => {
        if (wall.clientWidth !== packedWidth) queueWallLayout();
      }).observe(wall);
    }
    showWall();
  }

  const projectList = document.querySelector('[data-project-list]');
  const projectDetail = document.querySelector('[data-project-detail]');
  if (projectList || projectDetail) {
    if (projectList) {
      const projectsBoard = projectList.closest('[data-projects-board]');
      const projectUnderlay = projectsBoard?.querySelector('[data-project-underlay]');
      if (projectsBoard && projectUnderlay) {
        initProjectWall(projectsBoard, projectList, projectUnderlay);
      } else {
        projectList.append(...projects.map(renderProjectNote));
      }
      const emptyMessage = document.querySelector('[data-project-empty]');
      if (emptyMessage) emptyMessage.hidden = projects.length > 0;
    } else {
      const projectId = new URLSearchParams(location.search).get('id');
      const project = projects.find(({ id }) => id === projectId);
      if (project) {
        document.title = ui.projectTitleSuffix(project.title);
        projectDetail.replaceChildren(renderProject(project));
      } else {
        projectDetail.querySelector('h1').textContent = ui.projectNotFound;
      }
    }
  }

  const qrDialog = document.querySelector('#social-qr');
  if (!qrDialog) return;

  function wireDialogDismissal(dialog) {
    dialog.querySelector('[data-close-dialog]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  }

  const qrTitle = qrDialog.querySelector('#qr-title');
  const qrHelp = qrDialog.querySelector('#qr-help');
  const qrImage = qrDialog.querySelector('.qr-image');
  const qrDownload = qrDialog.querySelector('.qr-download');
  let qrOpener;
  wireDialogDismissal(qrDialog);
  qrDialog.addEventListener('close', () => qrOpener?.focus());

  function connectSocial(entry, platform) {
    if (platform.url) {
      linkAvailable(entry, platform.url.href, true, true);
    } else if (platform.qrImage) {
      const trigger = document.createElement('button');
      for (const attribute of entry.attributes) trigger.setAttribute(attribute.name, attribute.value);
      trigger.type = 'button';
      trigger.classList.add('social-qr-trigger');
      trigger.append(...entry.childNodes);
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-controls', qrDialog.id);
      trigger.addEventListener('click', () => {
        qrOpener = trigger;
        qrTitle.textContent = platform.name;
        qrHelp.textContent = ui.qrHelp(platform.app);
        qrImage.alt = ui.qrAlt(platform.name);
        qrImage.src = platform.qrImage.href;
        qrDownload.href = platform.qrImage.href;
        qrDialog.showModal();
      });
      entry.replaceWith(trigger);
    }
  }

  const socialPlatforms = [];
  for (const entry of document.querySelectorAll('.contact-links [data-social]')) {
    const key = entry.dataset.social;
    const labelText = entry.getAttribute('title') || entry.textContent.trim();
    if (labelText) {
      entry.dataset.label = labelText;
      entry.removeAttribute('title');
    }
    const qr = content.socialQr?.[key];
    const platform = {
      key,
      name: entry.textContent.trim(),
      url: webAddress(content.links?.[key]),
      qrImage: webAddress(qr?.image, true),
      app: qr?.app,
    };
    connectSocial(entry, platform);
    socialPlatforms.push(platform);
  }
  const socialCount = socialPlatforms.filter(({ url, qrImage }) => url || qrImage).length;
  const email = typeof content.email === 'string' ? content.email.trim() : '';
  const emailAvailable = /^[^\s<>"'@?&#]+@[^\s<>"'@?&#]+\.[^\s<>"'@?&#]+$/u.test(email);
  const emailHref = emailAvailable ? `mailto:${encodeURIComponent(email).replace('%40', '@')}` : '';
  if (emailHref) {
    for (const entry of document.querySelectorAll('[data-email]')) linkAvailable(entry, emailHref);
  }

  function setupWechatGroup() {
    const config = content.wechatGroup ?? {};
    const group = webAddress(config.groupImage, true);
    const admin = webAddress(config.adminImage, true);
    const adminHandle = config.adminHandle?.trim() || '';
    const expiry = Date.parse(config.groupExpiresAt);
    const dialog = document.querySelector('#wechat-join-dialog');
    const opener = document.querySelector('[data-wechat-join]');
    if (!dialog || !opener) return;
    const title = dialog.querySelector('#wechat-title');
    const groupHelp = dialog.querySelector('#wechat-group-help');
    const adminHelp = dialog.querySelector('#wechat-admin-help');
    const handle = adminHelp.querySelector('[data-wechat-handle]');
    const adminQrHelp = adminHelp.querySelector('[data-wechat-admin-qr-help]');
    const status = dialog.querySelector('#wechat-unavailable');
    const statusText = status.querySelector('[data-wechat-status]');
    const requestAddress = status.querySelector('[data-wechat-address]');
    const figure = dialog.querySelector('.wechat-qr-card');
    const image = figure.querySelector('img');
    const download = dialog.querySelector('.qr-download');
    const fallback = dialog.querySelector('[data-wechat-fallback]');
    const scanHelp = dialog.querySelector('#wechat-scan-help');
    const adminButton = dialog.querySelector('[data-wechat-admin]');
    const backButton = dialog.querySelector('[data-wechat-back]');
    const emailLink = fallback.querySelector('[data-wechat-request]');
    const failedImages = new Set();
    let mode;
    let expiryTimer;

    const canScanGroup = () => group && !config.pauseGroupCode && Date.now() < expiry && !failedImages.has(group.href);
    const canScanAdmin = () => admin && !failedImages.has(admin.href);
    const canContactAdmin = () => Boolean(adminHandle || canScanAdmin());
    handle.textContent = adminHandle;
    handle.parentElement.hidden = !adminHandle;
    if (emailHref) {
      const subject = encodeURIComponent(ui.wechatSubject);
      const message = encodeURIComponent(ui.wechatBody);
      emailLink.href = `${emailHref}?subject=${subject}&body=${message}`;
      requestAddress.textContent = email;
      requestAddress.hidden = false;
    } else {
      statusText.textContent = ui.wechatUnavailable;
    }

    function render(preferAdmin = false) {
      const groupReady = canScanGroup();
      const adminReady = canContactAdmin();
      mode = !preferAdmin && groupReady ? 'group' : adminReady ? 'admin' : 'unavailable';
      const showGroup = mode === 'group';
      const showAdmin = mode === 'admin';
      const code = showGroup ? group : showAdmin && canScanAdmin() ? admin : null;
      const help = showGroup ? groupHelp : showAdmin ? adminHelp : status;
      const heading = showAdmin ? ui.wechatAdminHeading : ui.wechatGroupHeading;
      if (title.textContent !== heading) title.textContent = heading;
      scanHelp.hidden = !(showGroup && adminReady);
      dialog.setAttribute('aria-describedby', scanHelp.hidden ? help.id : `${help.id} ${scanHelp.id}`);
      groupHelp.hidden = !showGroup;
      adminHelp.hidden = !showAdmin;
      status.hidden = mode !== 'unavailable';
      adminQrHelp.hidden = !showAdmin || !code;
      figure.hidden = !code;
      figure.dataset.code = mode;
      download.parentElement.hidden = !code;
      if (code) {
        image.alt = showGroup ? ui.wechatGroupQrAlt : ui.wechatAdminQrAlt;
        if (image.getAttribute('src') !== code.href) image.src = code.href;
        download.href = code.href;
      } else {
        image.removeAttribute('src');
        download.removeAttribute('href');
      }

      backButton.hidden = showGroup || !groupReady;
      emailLink.hidden = !emailHref || (showGroup && adminReady) || showAdmin;
      fallback.hidden = scanHelp.hidden && backButton.hidden && emailLink.hidden;
    }

    function refresh() {
      const groupReady = canScanGroup();
      if (dialog.open && !groupReady && (mode === 'group' || !backButton.hidden)) {
        render(mode !== 'group');
        title.focus({ preventScroll: true });
      }
      window.clearTimeout(expiryTimer);
      if (groupReady) {
        expiryTimer = window.setTimeout(refresh, Math.min(2_147_483_647, Math.max(1, expiry - Date.now())));
      }
    }

    opener.hidden = false;
    opener.addEventListener('click', () => {
      failedImages.clear();
      refresh();
      render();
      if (!dialog.open) dialog.showModal();
      title.focus({ preventScroll: true });
    });
    adminButton.addEventListener('click', () => {
      render(true);
      title.focus({ preventScroll: true });
    });
    backButton.addEventListener('click', () => {
      render();
      title.focus({ preventScroll: true });
    });
    image.addEventListener('error', () => {
      const source = image.getAttribute('src');
      if (!source) return;
      const preferAdmin = mode === 'admin';
      failedImages.add(source);
      render(preferAdmin);
      refresh();
      if (dialog.open) title.focus({ preventScroll: true });
    });
    wireDialogDismissal(dialog);
    dialog.addEventListener('close', () => opener.focus({ preventScroll: true }));
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', refresh);
    refresh();
  }
  setupWechatGroup();

  const contactStatus = document.querySelector('#contact-status');
  if (contactStatus && (emailAvailable || socialCount)) {
    const statusMessage = ui.contactPending(socialCount < socialPlatforms.length, !emailAvailable);
    contactStatus.hidden = !statusMessage;
    contactStatus.textContent = statusMessage;
  }

  const dialog = document.querySelector('#work-dialog');
  const dialogTitle = document.querySelector('#work-dialog-title');
  const dialogDescription = document.querySelector('#work-dialog-description');
  const dialogItems = document.querySelector('#work-dialog-items');

  if (dialog && dialogTitle && dialogDescription && dialogItems) {
    let opener;

    function renderStats(stats = []) {
      const list = document.createElement('dl');
      list.className = 'achievement-stats';

      for (const stat of stats) {
        if (!stat?.label || !String(stat.value ?? '').trim()) continue;
        const row = document.createElement('div');
        row.className = 'achievement-stat';
        const label = document.createElement('dt');
        label.textContent = stat.label;
        const value = document.createElement('dd');
        value.textContent = stat.value;
        if (stat.date) {
          const time = document.createElement('time');
          time.dateTime = stat.date;
          time.textContent = ui.recordedAt(stat.date);
          value.append(time);
        }
        row.append(label, value);
        list.append(row);
      }

      return list.childElementCount ? [list] : [];
    }

    function renderMediaCategory(category) {
      const hasLink = Boolean(category?.url);
      const card = document.createElement(hasLink ? 'a' : 'div');
      card.className = hasLink ? 'media-category-card' : 'media-category-card media-category-card--pending';
      if (hasLink) card.href = webAddress(category.url, true)?.href || category.url;

      const title = document.createElement('h3');
      title.className = 'media-category-title';
      title.textContent = category.title;

      const summary = document.createElement('p');
      summary.className = 'media-category-summary';
      summary.textContent = category.summary ?? '';

      if (hasLink) {
        const labelText = category.actionLabel || ui.viewNow;
        const btn = document.createElement('span');
        btn.className = 'media-category-icon-btn';
        btn.setAttribute('data-label', labelText);
        btn.setAttribute('aria-hidden', 'true');

        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '2.1');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        for (const d of [
          'M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20',
          'M8 7h8M8 11h6',
        ]) {
          const path = document.createElementNS(svgNS, 'path');
          path.setAttribute('d', d);
          svg.append(path);
        }
        btn.append(svg);

        const sr = document.createElement('span');
        sr.className = 'sr-only';
        sr.textContent = labelText;

        card.append(title, summary, btn, sr);
      } else {
        const action = document.createElement('span');
        action.className = 'media-category-action';
        action.textContent = category.actionLabel || ui.comingSoon;
        card.append(title, summary, action);
      }
      return card;
    }

    const renderResults = {
      media: (work) => {
        const list = document.createElement('div');
        list.className = 'media-categories';
        for (const category of (work.categories ?? [])) {
          if (!category?.title) continue;
          list.append(renderMediaCategory(category));
        }
        return list.childElementCount ? [list] : [];
      },
      writing: (work) => renderStats(work.stats),
    };

    document.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-open-work]');
      if (!trigger) return;
      const kind = trigger.dataset.openWork;
      const work = content.works?.[kind];
      if (!work || !renderResults[kind]) return;
      event.preventDefault();
      opener = trigger;
      dialogTitle.textContent = work.title;
      dialogDescription.textContent = work.description ?? '';
      const entries = renderResults[kind](work);
      if (entries.length) {
        dialogItems.replaceChildren(...entries);
      } else {
        const empty = document.createElement('p');
        empty.textContent = kind === 'writing' ? ui.writingEmpty : ui.mediaEmpty;
        dialogItems.replaceChildren(empty);
      }
      if (!dialog.open) dialog.showModal();
    });

    wireDialogDismissal(dialog);
    dialog.addEventListener('close', () => {
      const target = opener?.closest('[data-ticker-copy]')
        ? ticker.querySelector('.ticker-toggle:not([hidden])') ?? tickerItems.querySelector('[data-open-work]')
        : opener;
      target?.focus({ preventScroll: true });
    });
  }
})();
