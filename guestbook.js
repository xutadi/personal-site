(() => {
  const wall = document.querySelector('[data-note-wall]');
  const underlay = document.querySelector('[data-note-underlay]');
  const visitorWall = document.querySelector('[data-visitor-wall]');
  const board = wall.parentElement;
  const status = document.querySelector('[data-wall-status]');
  const submissionStatus = document.querySelector('[data-submission-status]');
  const toggle = document.querySelector('[data-toggle-wall]');
  const retry = document.querySelector('[data-wall-retry]');
  const more = document.querySelector('[data-more-notes]');
  const write = document.querySelector('[data-write-note]');
  const dialog = document.querySelector('#write-note');
  const form = document.querySelector('[data-note-form]');
  const result = document.querySelector('[data-note-result]');
  const messageField = form.elements.namedItem('message');
  const nicknameField = form.elements.namedItem('nickname');
  const submit = form.querySelector('[type="submit"]');
  const content = window.siteContent ?? {};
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
  let spreadVisitors = false;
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
    ownerToggle.setAttribute('aria-label', collapsed ? '展开站长便签' : '收起站长便签');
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
      grip.setAttribute('aria-label', '移动便签');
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
      signature.textContent = note.nickname || '匿名访客';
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

  function arrangeVisitors({ width, inset }) {
    const cards = [...visitorWall.children];
    if (!cards.length) {
      visitorWall.removeAttribute('data-arranged');
      return 0;
    }
    visitorWall.setAttribute('data-arranged', '');
    const visitorWidth = width < 600
      ? Math.min(276, Math.max(200, width - 36))
      : Math.min(286, Math.max(216, width * 0.21));
    visitorWall.style.setProperty('--visitor-note-width', `${visitorWidth}px`);

    const heights = cards.map(card => card.offsetHeight);
    let bottom = 0;

    if (spreadVisitors && cards.length > 1) {
      const gap = width < 600 ? 14 : 20;
      const columns = Math.max(1, Math.min(cards.length, Math.floor((width - inset * 2 + gap) / (visitorWidth + gap))));
      const gridWidth = columns * visitorWidth + (columns - 1) * gap;
      const startX = Math.max(inset, (width - gridWidth) / 2);
      const startY = width < 600 ? 22 : 34;
      const edges = Array.from({ length: columns }, () => startY);

      for (const [index, card] of cards.entries()) {
        const column = index < columns ? index : edges.indexOf(Math.min(...edges));
        const top = edges[column];
        const left = startX + column * (visitorWidth + gap);
        const hash = noteHash(card.dataset.noteKey);
        const lean = (((hash % 9) - 4) * 0.85).toFixed(2);
        card.style.setProperty('--wall-note-left', `${left}px`);
        card.style.setProperty('--wall-note-top', `${top}px`);
        card.style.setProperty('--note-lean', `${lean}deg`);
        const end = top + heights[index];
        edges[column] = end + gap;
        bottom = Math.max(bottom, end);
      }
      return bottom;
    }

    const anchorX = (width - visitorWidth) / 2;
    const boardDocTop = Math.max(0, board.getBoundingClientRect().top + window.scrollY);
    const firstScreenHeight = Math.max(360, window.innerHeight - boardDocTop);
    const topHeight = heights[0] || 200;
    const anchorY = Math.round(Math.max(
      width < 600 ? 24 : 44,
      Math.min(width < 600 ? 110 : 210, (firstScreenHeight - topHeight) * 0.38)
    ));
    const maxSpreadX = width < 600 ? Math.min(24, Math.max(8, (width - visitorWidth) * 0.36)) : Math.min(54, width * 0.045);
    const maxSpreadY = width < 600 ? 22 : 34;

    for (const [ageIndex, card] of cards.entries()) {
      let dx = 0;
      let dy = 0;
      let lean = '-1.20';
      if (ageIndex > 0) {
        const hash = noteHash(card.dataset.noteKey);
        const ring = Math.min(1, 0.38 + Math.min(ageIndex, 8) * 0.08);
        const theta = ageIndex * 2.399963 + (hash % 360) * 0.004;
        dx = Math.round(Math.cos(theta) * maxSpreadX * ring);
        dy = Math.round(Math.sin(theta) * maxSpreadY * ring + Math.min(ageIndex, 6) * 3);
        lean = (((hash % 11) - 5) * 1.15).toFixed(2);
      }
      const left = Math.max(inset, Math.min(width - visitorWidth - inset, anchorX + dx));
      const top = Math.max(16, anchorY + dy);
      card.style.setProperty('--wall-note-left', `${left}px`);
      card.style.setProperty('--wall-note-top', `${top}px`);
      card.style.setProperty('--note-lean', `${lean}deg`);
      bottom = Math.max(bottom, top + heights[ageIndex]);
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

    const visitorBottom = arrangeVisitors({ width, inset });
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
    toggle.hidden = approved.length < 2;
    toggle.textContent = spreadVisitors ? '收拢到中心' : `摊开访客便签 (${approved.length})`;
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
    status.textContent = '正在加载访客留言…';
    try {
      const page = await loadNotes();
      approved.splice(0, approved.length, ...page.notes);
      nextCursor = page.nextCursor;
      showWall(true);
      retry.hidden = true;
      status.textContent = '';
    } catch {
      retry.hidden = false;
      status.textContent = '暂时无法加载访客留言。';
    } finally {
      retry.disabled = false;
      visitorWall.setAttribute('aria-busy', 'false');
    }
  }

  toggle.addEventListener('click', () => {
    spreadVisitors = !spreadVisitors;
    for (const key of notePositions.keys()) {
      if (key.startsWith('visitor:')) notePositions.delete(key);
    }
    for (const note of visitorWall.querySelectorAll('.guestbook-note')) {
      note.removeAttribute('data-note-moved');
      for (const property of ['--note-drag-x', '--note-drag-y', '--note-drag-layer']) {
        note.style.removeProperty(property);
      }
    }
    showWall(false);
  });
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
      status.textContent = added.length ? `已加载 ${added.length} 张便签。` : '已显示全部留言。';
    } catch {
      status.textContent = '加载失败，请再试一次。';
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
    if (!message || [...message].length > 180) messageField.setCustomValidity('请输入 1–180 字的留言。');
    if ([...nickname].length > 24) nicknameField.setCustomValidity('昵称最多 24 字。');
    if (!form.reportValidity()) return;

    submissionId ??= Array.from(crypto.getRandomValues(new Uint8Array(16)),
      (byte) => byte.toString(16).padStart(2, '0')).join('');
    const data = { id: submissionId, message, nickname, color: form.elements.namedItem('color').value };
    submit.disabled = true;
    const fields = [...form.querySelectorAll('input, textarea')];
    for (const field of fields) field.disabled = true;
    result.textContent = '正在提交…';
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(requestTimeoutMs),
      });
      if (response.status === 429) {
        result.textContent = '提交得有点频繁，请稍后再试。';
      } else if (response.status === 400) {
        result.textContent = '留言内容或昵称不符合要求，请检查后再试。';
      } else if (response.status === 403) {
        result.textContent = '当前访问地址未获得留言权限，请联系站长检查配置。';
      } else if (response.status === 202) {
        form.reset();
        submissionId = undefined;
        result.textContent = '';
        dialog.close();
        submissionStatus.textContent = '已收到，审核后上墙。';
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
          spreadVisitors = false;
          showWall(true);
          newestNoteId = null;
          submissionStatus.textContent = '已贴上留言墙最上层！拖动图钉可挪动查看下方便签。';
          const freshCard = visitorWall.querySelector('[data-note-top]');
          if (freshCard) {
            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            freshCard.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center', inline: 'nearest' });
          }
        } else {
          submissionStatus.textContent = '已贴上留言墙，请刷新查看。';
          await loadWall();
        }
      }
    } catch {
      result.textContent = '暂时无法提交，内容已保留。请稍后再试。';
    } finally {
      submit.disabled = false;
      for (const field of fields) field.disabled = false;
    }
  });

  loadWall();
})();
