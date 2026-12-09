(() => {
  const wall = document.querySelector('[data-note-wall]');
  const underlay = document.querySelector('[data-note-underlay]');
  const visitorWall = document.querySelector('[data-visitor-wall]');
  const board = wall.parentElement;
  const status = document.querySelector('[data-wall-status]');
  const submissionStatus = document.querySelector('[data-submission-status]');
  const retry = document.querySelector('[data-wall-retry]');
  const more = document.querySelector('[data-more-notes]');
  const write = document.querySelector('[data-write-note]');
  const dialog = document.querySelector('#write-note');
  const form = document.querySelector('[data-note-form]');
  const result = document.querySelector('[data-note-result]');
  const messageField = form.elements.namedItem('message');
  const nicknameField = form.elements.namedItem('nickname');
  const submit = form.querySelector('[type="submit"]');
  const isEn = document.documentElement.lang.toLowerCase().startsWith('en');
  const rawContent = window.siteContent ?? {};
  const content = isEn && rawContent.locales?.en ? { ...rawContent, ...rawContent.locales.en } : rawContent;
  const ui = isEn
    ? {
        expandOwner: 'Expand host note',
        collapseOwner: 'Collapse host note',
        moveNote: 'Move sticky note',
        anonymous: 'Anonymous',
        loadingNotes: 'Loading visitor notes…',
        loadError: 'Unable to load visitor notes right now.',
        loadedMore: (n) => (n ? `Loaded ${n} more ${n === 1 ? 'note' : 'notes'}.` : 'All notes shown.'),
        retryError: 'Failed to load. Please try again.',
        invalidMessage: 'Please enter 1–180 characters.',
        invalidNickname: 'Nickname can be up to 24 characters.',
        submitting: 'Posting…',
        rateLimit: 'Too many posts—please try again in a moment.',
        badRequest: 'Please check your message or nickname and try again.',
        forbiddenOrigin: 'This page origin is not allowed to post notes.',
        queued: 'Received—your note will appear after review.',
        posted: 'Pinned to the wall! Drag the pin to move it.',
        postedRefresh: 'Pinned to the wall—refresh to view.',
        submitFallback: 'Could not post right now. Your text is saved—please try again shortly.',
      }
    : {
        expandOwner: '展开站长便签',
        collapseOwner: '收起站长便签',
        moveNote: '移动便签',
        anonymous: '匿名访客',
        loadingNotes: '正在加载访客留言…',
        loadError: '暂时无法加载访客留言。',
        loadedMore: (n) => (n ? `已加载 ${n} 张便签。` : '已显示全部留言。'),
        retryError: '加载失败，请再试一次。',
        invalidMessage: '请输入 1–180 字的留言。',
        invalidNickname: '昵称最多 24 字。',
        submitting: '正在提交…',
        rateLimit: '提交得有点频繁，请稍后再试。',
        badRequest: '留言内容或昵称不符合要求，请检查后再试。',
        forbiddenOrigin: '当前访问地址未获得留言权限，请联系站长检查配置。',
        queued: '已收到，审核后上墙。',
        posted: '已贴上留言墙！拖动图钉可挪动便签。',
        postedRefresh: '已贴上留言墙，请刷新查看。',
        submitFallback: '暂时无法提交，内容已保留。请稍后再试。',
      };
  const colors = ['yellow', 'blue', 'cream'];
  const drawings = ['camera', 'sprout', 'heart', 'coffee', 'fold', 'glasses', 'spark', 'cloud', 'mouse', 'clip', 'pencil', 'book'];
  const exampleDrawings = ['glasses', 'pencil', 'sprout', 'mouse', 'spark', 'camera', 'fold', null, null, null, null, 'book'];
  const sampleDate = content.guestbookExampleDate;
  const examples = (content.guestbookExamples ?? []).map((message, index) => ({
    message, color: colors[(index * 2) % colors.length], sketch: exampleDrawings[index], createdDate: sampleDate,
  }));
  const approved = [];
  const notePositions = new Map();
  const noteDirections = {
    ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  };
  const BASE_VISITOR_LAYER = 30;
  let nextCursor = null;
  let submissionId;
  let newestNoteId = null;
  let drawnVisitorKey = '';
  let packedWidth = 0;
  let layoutFrame = 0;
  let drawnNotes = -1;
  let drawnBacking = -1;
  let noteDrag;
  let noteLayer = BASE_VISITOR_LAYER;
  const svgNamespace = 'http://www.w3.org/2000/svg';

  function displayDate(time, date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    time.dateTime = date;
    time.textContent = date.replaceAll('-', '.');
  }

  const owner = document.querySelector('[data-owner-note]');
  const ownerBody = document.querySelector('#owner-note-content');
  const ownerToggle = owner.querySelector('[data-owner-toggle]');
  const compactWall = window.matchMedia('(max-width: 600px)');
  const ownerStorageKey = 'xutadi.ownernote.collapsed';
  let ownerCollapsed;
  try {
    const saved = sessionStorage.getItem(ownerStorageKey);
    if (saved !== null) ownerCollapsed = saved === 'true';
  } catch {
    // The note works even when session storage is unavailable.
  }

  function syncOwnerNote() {
    const collapsed = ownerCollapsed ?? compactWall.matches;
    owner.toggleAttribute('data-collapsed', collapsed);
    ownerBody.inert = collapsed;
    ownerToggle.setAttribute('aria-expanded', String(!collapsed));
    ownerToggle.setAttribute('aria-label', collapsed ? ui.expandOwner : ui.collapseOwner);
  }

  if (content.guestbookOwnerNote?.message) ownerBody.querySelector('p').textContent = content.guestbookOwnerNote.message;
  displayDate(ownerBody.querySelector('time'), content.guestbookOwnerNote?.date);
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

  function renderNote(note, key, visitor = false) {
    const item = document.createElement('li');
    item.className = 'guestbook-note';
    item.dataset.noteKey = key;
    item.dataset.color = note.color;
    const stampKey = note.id || note.message || note.sketch + note.color;
    const stampSide = Array.from(stampKey).reduce((sum, char) => sum + char.codePointAt(0), 0) % 2;
    item.dataset.dateSide = stampSide ? 'left' : 'right';
    const edge = note.color === 'blue' || note.color === 'cream' ? 'folded' : 'worn';
    const paper = noteIllustration('guestbook-paper', '0 0 200 200', `wall-paper-${edge}`);
    paper.setAttribute('preserveAspectRatio', 'none');
    const pin = document.createElement('span');
    pin.className = 'guestbook-pin';
    pin.setAttribute('aria-hidden', 'true');
    const grip = document.createElement(note.message ? 'button' : 'span');
    grip.className = 'guestbook-note-grip';
    grip.append(pin);
    item.append(paper, grip);
    if (note.message) {
      grip.type = 'button';
      grip.setAttribute('aria-label', ui.moveNote);
      grip.setAttribute('aria-describedby', 'note-move-help');
      const message = document.createElement('p');
      message.className = 'note-message';
      message.textContent = note.message;
      item.append(message);
    } else {
      item.setAttribute('data-sketch-only', '');
      item.setAttribute('aria-hidden', 'true');
    }
    if (note.sketch) item.append(noteIllustration('guestbook-sketch', '0 0 88 64', `wall-ink-${note.sketch}`));

    const footer = document.createElement('div');
    footer.className = 'guestbook-note-footer';
    if (visitor) {
      const signature = document.createElement('span');
      signature.className = 'guestbook-signature';
      signature.textContent = note.nickname || ui.anonymous;
      footer.append(signature);
    }
    const date = document.createElement('time');
    date.className = 'guestbook-date guestbook-date-sticker';
    const approvalDate = new Date(Number(note.approvedAt) + 8 * 60 * 60 * 1000);
    const fallbackDate = Number.isFinite(approvalDate.getTime()) ? approvalDate.toISOString().slice(0, 10) : '';
    displayDate(date, note.createdDate || fallbackDate);
    if (date.dateTime) {
      footer.append(date);
    }
    item.append(footer);
    return item;
  }

  function positionNote(note, x, y, layer) {
    const left = note.offsetLeft;
    const top = note.offsetTop;
    // Leave room for the pin and the date sticker when a note reaches the edge.
    const minX = 9 - left;
    const maxX = board.clientWidth - left - note.offsetWidth - 9;
    const minY = 14 - top;
    const maxY = board.clientHeight - top - note.offsetHeight - 8;
    x = Math.max(minX, Math.min(maxX, x));
    y = Math.max(minY, Math.min(maxY, y));
    note.style.setProperty('--note-drag-x', `${x}px`);
    note.style.setProperty('--note-drag-y', `${y}px`);
    note.style.setProperty('--note-drag-layer', String(layer));
    note.setAttribute('data-note-moved', '');
    notePositions.set(note.dataset.noteKey, { x, y, layer });
  }

  function finishNoteDrag(event) {
    if (!noteDrag || (event && noteDrag.pointerId !== event.pointerId)) return;
    const { note, pointerId, moved, startX, startY } = noteDrag;
    noteDrag = undefined;
    note.removeAttribute('data-note-dragging');
    if (note.hasPointerCapture(pointerId)) note.releasePointerCapture(pointerId);
    if (!moved && event?.type === 'pointerup' && note.closest('[data-visitor-wall]')) {
      positionNote(note, startX, startY, ++noteLayer);
    }
  }

  board.addEventListener('pointerdown', (event) => {
    if (noteDrag || !event.isPrimary || event.button !== 0) return;
    const note = event.target.closest('.guestbook-note');
    if (!note || (event.pointerType === 'touch' && !event.target.closest('.guestbook-note-grip'))) return;
    const { x: startX = 0, y: startY = 0 } = notePositions.get(note.dataset.noteKey) ?? {};
    noteDrag = { note, startX, startY, pageX: event.pageX, pageY: event.pageY, pointerId: event.pointerId, moved: false };
    note.setPointerCapture(event.pointerId);
  });

  board.addEventListener('pointermove', (event) => {
    if (!noteDrag || noteDrag.pointerId !== event.pointerId) return;
    const { note, startX, startY, pageX, pageY } = noteDrag;
    const dx = event.pageX - pageX;
    const dy = event.pageY - pageY;
    if (noteDrag.layer === undefined) {
      if (Math.hypot(dx, dy) < 4) return;
      noteDrag.moved = true;
      noteDrag.layer = ++noteLayer;
      note.setAttribute('data-note-dragging', '');
    }
    positionNote(note, startX + dx, startY + dy, noteDrag.layer);
  });
  board.addEventListener('pointerup', finishNoteDrag);
  board.addEventListener('pointercancel', finishNoteDrag);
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
    const inset = width < 600 ? 9 : 12;
    const minimum = Math.max(148, width * .105);
    const columns = Math.max(1, Math.floor((width - inset * 2) / minimum));
    const overlap = columns > 1 ? Math.min(9, width * .015) : 0;
    const noteWidth = Math.max(1, (width - inset * 2 + overlap * (columns - 1)) / columns);
    const usableHeight = window.innerHeight - wall.getBoundingClientRect().top - window.scrollY;
    const rows = Math.max(5, Math.ceil(usableHeight / (noteWidth * .96)));
    return { width, inset, columns, overlap, noteWidth, rows };
  }

  function noteHash(value) {
    let hash = 0;
    for (const char of String(value || '')) {
      hash = (hash * 31 + char.codePointAt(0)) >>> 0;
    }
    return hash;
  }

  function arrangeVisitors({ width, inset, columns, overlap, noteWidth, bottom: boardBottom }) {
    const cards = [...visitorWall.children];
    if (!cards.length) {
      visitorWall.removeAttribute('data-arranged');
      return 0;
    }
    visitorWall.setAttribute('data-arranged', '');
    const visitorWidth = noteWidth;
    visitorWall.style.setProperty('--wall-note-width', `${visitorWidth}px`);

    const heights = cards.map(card => card.offsetHeight);
    const stepX = Math.max(1, visitorWidth - overlap);
    const stepY = Math.max(120, Math.round(visitorWidth * 0.96));
    const maxLeft = Math.max(inset, width - visitorWidth - inset);
    const centerX = Math.max(inset, Math.min(maxLeft, (width - visitorWidth) / 2));
    const boardDocTop = Math.max(0, board.getBoundingClientRect().top + window.scrollY);
    const firstScreenHeight = Math.max(360, window.innerHeight - boardDocTop);
    const topHeight = heights[0] || Math.round(visitorWidth * 0.96);
    const anchorY = Math.round(Math.max(
      width < 600 ? 24 : 44,
      Math.min(width < 600 ? 110 : 210, (firstScreenHeight - topHeight) * 0.38)
    ));
    const maxTop = Math.max(anchorY + stepY * 2, boardBottom - topHeight);

    const slots = [];
    if (columns >= 3) {
      const dcLimit = columns + 1;
      const drMin = -Math.floor((anchorY - 16) / stepY);
      const drMax = Math.floor((maxTop - anchorY) / stepY);
      for (let dr = drMin; dr <= drMax; dr++) {
        const top = Math.round(anchorY + dr * stepY);
        if (top < 16 || top > maxTop) continue;
        for (let dc = -dcLimit; dc <= dcLimit; dc++) {
          const rawLeft = centerX + dc * stepX;
          if (rawLeft < inset - 4 || rawLeft > maxLeft + 4) continue;
          const left = Math.round(Math.max(inset, Math.min(maxLeft, rawLeft)));
          slots.push({
            left,
            top,
            dist: Math.hypot(dc, dr * 1.05),
            angle: Math.atan2(dr, dc),
          });
        }
      }
      slots.sort((a, b) => (a.dist - b.dist) || (a.angle - b.angle));
    } else {
      slots.push({ left: Math.round(centerX), top: anchorY, dist: 0, angle: 0 });
      const leftCol = Math.round(inset);
      const rightCol = Math.round(maxLeft);
      const rowOffsets = [];
      for (let dr = 1; anchorY + dr * stepY <= maxTop; dr++) rowOffsets.push(dr);
      if (anchorY - stepY >= 16) rowOffsets.splice(1, 0, -1);
      for (const dr of rowOffsets) {
        const top = Math.round(anchorY + dr * stepY);
        const absDr = Math.abs(dr);
        slots.push({ left: leftCol, top, dist: absDr + 0.1, angle: -1 });
        if (rightCol - leftCol > visitorWidth * 0.35) {
          slots.push({ left: rightCol, top, dist: absDr + 0.2, angle: 1 });
        }
      }
      slots.sort((a, b) => (a.dist - b.dist) || (a.angle - b.angle));
    }

    if (!slots.length) slots.push({ left: Math.round(centerX), top: anchorY, dist: 0, angle: 0 });

    let bottom = 0;
    for (const [index, card] of cards.entries()) {
      const chronoIndex = cards.length - 1 - index;
      const layerIndex = Math.floor(chronoIndex / slots.length);
      const slot = slots[chronoIndex % slots.length];
      const hash = noteHash(card.dataset.noteKey);
      let left = slot.left;
      let top = slot.top;
      if (layerIndex > 0) {
        const dx = ((layerIndex * 11 + hash) % 15) - 7;
        const dy = ((layerIndex * 9 + hash) % 13) - 6;
        left = Math.max(inset, Math.min(maxLeft, left + dx));
        top = Math.max(16, top + dy);
      }
      const lean = chronoIndex === 0 && layerIndex === 0
        ? '-1.20'
        : (((hash % 9) - 4) * 0.95).toFixed(2);
      card.style.setProperty('--wall-note-left', `${left}px`);
      card.style.setProperty('--wall-note-top', `${top}px`);
      card.style.setProperty('--note-lean', `${lean}deg`);
      bottom = Math.max(bottom, top + heights[index]);
    }
    return bottom;
  }

  function arrangeWall({ width, inset, columns, overlap, noteWidth }) {
    if (!width) return;
    packedWidth = width;
    const stagger = width < 600 ? [13, 34] : [16, 49, 9, 63, 25, 42, 13, 57, 33];
    const edges = Array.from({ length: columns }, (_, index) => stagger[index % stagger.length]);
    wall.setAttribute('data-arranged', '');
    wall.style.setProperty('--wall-note-width', `${noteWidth}px`);

    const cards = [...wall.children];
    const heights = cards.map(card => card.offsetHeight);
    let bottom = 0;
    for (const [index, card] of cards.entries()) {
      const column = index < columns ? index : edges.indexOf(Math.min(...edges));
      const top = edges[column];
      card.style.setProperty('--wall-note-left', `${inset + column * (noteWidth - overlap)}px`);
      card.style.setProperty('--wall-note-top', `${top}px`);
      const end = top + heights[index];
      const overlapY = card.hasAttribute('data-sketch-only') ? 14 : 4;
      edges[column] = end - overlapY + ((index * 7) % 17);
      bottom = Math.max(bottom, end);
    }

    underlay.style.setProperty('--wall-note-width', `${noteWidth}px`);
    const step = noteWidth - overlap;
    [...underlay.children].forEach((card, index) => {
      const pair = index % columns;
      const row = Math.floor(index / columns);
      const drift = row % 2 ? -.27 : .42;
      const left = inset + (pair + drift) * step + ((index * 13) % 21) - 10;
      const top = 7 + row * noteWidth * 1.28 + ((index * 23) % 51);
      card.style.setProperty('--wall-note-left', `${left}px`);
      card.style.setProperty('--wall-note-top', `${top}px`);
    });

    const visitorBottom = arrangeVisitors({ width, inset, columns, overlap, noteWidth, bottom });
    wall.style.setProperty('--wall-height', `${Math.max(bottom, visitorBottom) + 24}px`);

    if (notePositions.size) {
      for (const note of board.querySelectorAll('[data-note-key]')) {
        const saved = notePositions.get(note.dataset.noteKey);
        if (saved) positionNote(note, saved.x, saved.y, saved.layer);
      }
    }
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

  function makeSketch(index, key) {
    const paper = ['cream', 'lavender', 'yellow', 'blue', 'cream'];
    return renderNote({
      sketch: drawings[index % drawings.length],
      color: paper[index % paper.length],
      createdDate: sampleDate,
    }, key);
  }

  function showWall(forceRender = true) {
    const geometry = measureWall();
    const notes = examples;
    const amount = Math.max(0, Math.min(78, geometry.columns * geometry.rows) - notes.length);
    const backing = Math.min(45, geometry.columns * (geometry.rows - 1));
    const visitorKey = approved.map((note) => note.id).join(',');
    if (forceRender || drawnNotes !== amount || drawnBacking !== backing || drawnVisitorKey !== visitorKey || geometry.width !== packedWidth) {
      finishNoteDrag();
    }
    if (drawnNotes !== amount) {
      const sketches = Array.from({ length: amount }, (_, index) => makeSketch(index, `sketch:${index}`));
      const entries = [];
      for (const [index, note] of notes.entries()) {
        entries.push(renderNote(note, `sample:${index}`, false));
        entries.push(...sketches.slice(Math.floor(index * amount / notes.length), Math.floor((index + 1) * amount / notes.length)));
      }
      wall.replaceChildren(...(notes.length ? entries : sketches));
      drawnNotes = amount;
    }
    if (drawnBacking !== backing) {
      underlay.replaceChildren(...Array.from({ length: backing }, (_, index) => makeSketch(index + 5, `back:${index}`)));
      drawnBacking = backing;
    }
    if (forceRender || drawnVisitorKey !== visitorKey) {
      const visitorItems = approved.map((note, index) => {
        const item = renderNote(note, `visitor:${note.id}`, true);
        item.style.setProperty('--visitor-layer', String(BASE_VISITOR_LAYER + (approved.length - 1 - index)));
        if (index === 0) item.setAttribute('data-note-top', '');
        if (note.id === newestNoteId) {
          item.setAttribute('data-note-fresh', '');
          item.addEventListener('animationend', () => item.removeAttribute('data-note-fresh'), { once: true });
          setTimeout(() => item.removeAttribute('data-note-fresh'), 700);
        }
        return item;
      });
      visitorWall.replaceChildren(...visitorItems);
      drawnVisitorKey = visitorKey;
      noteLayer = Math.max(noteLayer, BASE_VISITOR_LAYER + approved.length + 2);
    }
    arrangeWall(geometry);
    more.hidden = !nextCursor;
  }

  showWall();

  if (location.protocol === 'file:') {
    visitorWall.setAttribute('aria-busy', 'false');
    return;
  }

  const endpoint = new URL(content.guestbookEndpoint || '/api/notes', document.baseURI);
  const requestTimeoutMs = 8000;
  write.hidden = false;

  async function loadNotes(cursor = null) {
    const url = new URL(endpoint);
    if (cursor) url.searchParams.set('cursor', cursor);
    const response = await fetch(url, { signal: AbortSignal.timeout(requestTimeoutMs) });
    if (!response.ok) throw new Error('Failed to load notes');
    return response.json();
  }

  async function loadWall() {
    retry.disabled = true;
    visitorWall.setAttribute('aria-busy', 'true');
    status.textContent = ui.loadingNotes;
    try {
      const page = await loadNotes();
      approved.splice(0, approved.length, ...page.notes);
      nextCursor = page.nextCursor;
      showWall(true);
      retry.hidden = true;
      status.textContent = '';
    } catch {
      retry.hidden = false;
      status.textContent = ui.loadError;
    } finally {
      retry.disabled = false;
      visitorWall.setAttribute('aria-busy', 'false');
    }
  }

  retry.addEventListener('click', loadWall);
  more.addEventListener('click', async () => {
    if (!nextCursor) return;
    more.disabled = true;
    visitorWall.setAttribute('aria-busy', 'true');
    try {
      const page = await loadNotes(nextCursor);
      const seen = new Set(approved.map((item) => item.id));
      const added = page.notes.filter((item) => !seen.has(item.id));
      approved.push(...added);
      nextCursor = page.nextCursor;
      showWall(true);
      status.textContent = ui.loadedMore(added.length);
    } catch {
      status.textContent = ui.retryError;
    } finally {
      more.disabled = false;
      visitorWall.setAttribute('aria-busy', 'false');
    }
  });

  write.addEventListener('click', () => {
    dialog.showModal();
    messageField.focus();
  });
  document.querySelector('[data-close-note]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => write.focus());

  form.addEventListener('input', () => {
    messageField.setCustomValidity('');
    nicknameField.setCustomValidity('');
    submissionId = undefined;
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const message = messageField.value.trim();
    const nickname = nicknameField.value.trim();
    if (!message || [...message].length > 180) messageField.setCustomValidity(ui.invalidMessage);
    if ([...nickname].length > 24) nicknameField.setCustomValidity(ui.invalidNickname);
    if (!form.reportValidity()) return;

    submissionId ??= Array.from(crypto.getRandomValues(new Uint8Array(16)),
      (byte) => byte.toString(16).padStart(2, '0')).join('');
    const data = { id: submissionId, message, nickname, color: form.elements.namedItem('color').value };
    submit.disabled = true;
    const fields = [...form.querySelectorAll('input, textarea')];
    for (const field of fields) field.disabled = true;
    result.textContent = ui.submitting;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(requestTimeoutMs),
      });
      if (response.status === 429) {
        result.textContent = ui.rateLimit;
      } else if (response.status === 400) {
        result.textContent = ui.badRequest;
      } else if (response.status === 403) {
        result.textContent = ui.forbiddenOrigin;
      } else if (response.status === 202) {
        form.reset();
        submissionId = undefined;
        result.textContent = '';
        dialog.close();
        submissionStatus.textContent = ui.queued;
      } else if (!response.ok) {
        throw new Error('Failed to submit note');
      } else {
        const payload = await response.json().catch(() => null);
        form.reset();
        submissionId = undefined;
        result.textContent = '';
        dialog.close();
        if (payload?.note) {
          const existingIndex = approved.findIndex((item) => item.id === payload.note.id);
          if (existingIndex !== -1) approved.splice(existingIndex, 1);
          approved.unshift(payload.note);
          notePositions.delete(`visitor:${payload.note.id}`);
          newestNoteId = payload.note.id;
          showWall(true);
          newestNoteId = null;
          submissionStatus.textContent = ui.posted;
          const freshCard = visitorWall.querySelector('[data-note-top]');
          if (freshCard) {
            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            freshCard.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center', inline: 'nearest' });
          }
        } else {
          submissionStatus.textContent = ui.postedRefresh;
          await loadWall();
        }
      }
    } catch {
      result.textContent = ui.submitFallback;
    } finally {
      submit.disabled = false;
      for (const field of fields) field.disabled = false;
    }
  });

  loadWall();
})();
