/**
 * PDF Viewer – Main application logic
 * Uses PDF.js (loaded via CDN in index.html)
 */

'use strict';

// ── PDF.js setup ──────────────────────────────────────────────────────────────

const pdfjsLib = window['pdfjs-dist/build/pdf'];
pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

// ── Application state ─────────────────────────────────────────────────────────

const state = {
  pdfDoc:        null,
  currentPage:   1,
  totalPages:    0,
  scale:         1.0,
  fitMode:       'none',   // 'none' | 'width' | 'page'
  isRendering:   false,
  pendingPage:   null,
  textCache:     {},       // pageNum → plain-text string
  searchResults: [],
  activeResult:  -1,
};

// ── DOM references ────────────────────────────────────────────────────────────

const $ = (id) => document.getElementById(id);

const dropzone        = $('dropzone');
const viewer          = $('viewer');
const fileInput       = $('file-input');
const fileNameEl      = $('file-name');
const canvas          = $('pdf-canvas');
const textLayerEl     = $('text-layer');
const canvasArea      = $('canvas-area');
const canvasWrapper   = $('canvas-wrapper');
const loadingOverlay  = $('loading-overlay');
const printContainer  = $('print-container');

const pageInput       = $('page-input');
const pageCountEl     = $('page-count');
const zoomDisplay     = $('zoom-display');

const btnNewFile      = $('btn-new-file');
const btnPrev         = $('btn-prev');
const btnNext         = $('btn-next');
const btnZoomIn       = $('btn-zoom-in');
const btnZoomOut      = $('btn-zoom-out');
const btnFitWidth     = $('btn-fit-width');
const btnFitPage      = $('btn-fit-page');
const btnSearchToggle = $('btn-search-toggle');
const btnPrint        = $('btn-print');

const searchPanel     = $('search-panel');
const btnCloseSearch  = $('btn-close-search');
const searchInput     = $('search-input');
const btnDoSearch     = $('btn-do-search');
const searchStatus    = $('search-status');
const searchResults   = $('search-results');

const ctx             = canvas.getContext('2d');

// ── File loading ──────────────────────────────────────────────────────────────

fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) loadPDF(file);
});

btnNewFile.addEventListener('click', () => {
  fileInput.value = '';
  fileInput.click();
});

// Drag & drop on the dropzone
dropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropzone.classList.add('drag-over');
});
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file && file.type === 'application/pdf') {
    loadPDF(file);
  } else {
    alert('Bitte wählen Sie eine gültige PDF-Datei aus.');
  }
});

// Drag & drop anywhere on the viewer (replace PDF)
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => {
  e.preventDefault();
  if (!state.pdfDoc) return;
  const file = e.dataTransfer.files[0];
  if (file && file.type === 'application/pdf') loadPDF(file);
});

async function loadPDF(file) {
  showLoading(true);
  try {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;

    state.pdfDoc      = pdf;
    state.totalPages  = pdf.numPages;
    state.currentPage = 1;
    state.textCache   = {};
    state.searchResults = [];
    state.activeResult  = -1;

    fileNameEl.textContent = file.name;
    fileNameEl.title       = file.name;
    pageCountEl.textContent = state.totalPages;
    pageInput.max = state.totalPages;

    // Reset search panel
    clearSearchResults();

    dropzone.classList.add('hidden');
    viewer.classList.remove('hidden');

    // Default to fit-width on first load
    state.fitMode = 'width';
    await renderPage(1);
  } catch (err) {
    console.error('Fehler beim Laden der PDF:', err);
    alert('Die Datei konnte nicht geladen werden. Bitte überprüfen Sie, ob es sich um eine gültige PDF-Datei handelt.');
  } finally {
    showLoading(false);
  }
}

// ── Rendering ─────────────────────────────────────────────────────────────────

async function renderPage(num) {
  if (!state.pdfDoc) return;

  // Queue if already rendering
  if (state.isRendering) {
    state.pendingPage = num;
    return;
  }
  state.isRendering = true;
  showLoading(true);

  try {
    const page = await state.pdfDoc.getPage(num);
    const scale = computeScale(page);

    const viewport = page.getViewport({ scale });

    canvas.width  = viewport.width;
    canvas.height = viewport.height;
    canvasWrapper.style.width  = viewport.width  + 'px';
    canvasWrapper.style.height = viewport.height + 'px';
    textLayerEl.style.width    = viewport.width  + 'px';
    textLayerEl.style.height   = viewport.height + 'px';

    // Render PDF page onto canvas
    const renderCtx = { canvasContext: ctx, viewport };
    await page.render(renderCtx).promise;

    // Render text layer (enables text selection)
    textLayerEl.innerHTML = '';
    const textContent = await page.getTextContent();
    pdfjsLib.renderTextLayer({
      textContentSource: textContent,
      container:  textLayerEl,
      viewport,
      textDivs:   [],
    });

    // Update state & UI
    state.currentPage = num;
    state.scale       = scale;
    pageInput.value   = num;
    zoomDisplay.textContent = Math.round(scale * 100) + '%';
    btnPrev.disabled  = num <= 1;
    btnNext.disabled  = num >= state.totalPages;

    // Scroll canvas area to top when changing pages
    canvasArea.scrollTo({ top: 0, behavior: 'instant' });
  } catch (err) {
    console.error('Fehler beim Rendern der Seite:', err);
  } finally {
    showLoading(false);
    state.isRendering = false;

    if (state.pendingPage !== null) {
      const next = state.pendingPage;
      state.pendingPage = null;
      await renderPage(next);
    }
  }
}

function computeScale(page) {
  if (state.fitMode === 'width') {
    const availableWidth = canvasArea.clientWidth - 48; // subtract padding
    const unscaled = page.getViewport({ scale: 1 });
    return Math.max(0.2, availableWidth / unscaled.width);
  }
  if (state.fitMode === 'page') {
    const availableWidth  = canvasArea.clientWidth  - 48;
    const availableHeight = canvasArea.clientHeight - 56;
    const unscaled = page.getViewport({ scale: 1 });
    return Math.min(
      availableWidth  / unscaled.width,
      availableHeight / unscaled.height,
      4.0,
    );
  }
  return state.scale;
}

// ── Navigation ────────────────────────────────────────────────────────────────

btnPrev.addEventListener('click', () => {
  if (state.currentPage > 1) renderPage(state.currentPage - 1);
});

btnNext.addEventListener('click', () => {
  if (state.currentPage < state.totalPages) renderPage(state.currentPage + 1);
});

pageInput.addEventListener('change', () => {
  const num = parseInt(pageInput.value, 10);
  if (num >= 1 && num <= state.totalPages) {
    renderPage(num);
  } else {
    pageInput.value = state.currentPage;
  }
});

document.addEventListener('keydown', (e) => {
  if (!state.pdfDoc) return;
  const tag = document.activeElement.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea') return;

  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
    e.preventDefault();
    if (state.currentPage > 1) renderPage(state.currentPage - 1);
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') {
    e.preventDefault();
    if (state.currentPage < state.totalPages) renderPage(state.currentPage + 1);
  } else if (e.key === 'Home') {
    renderPage(1);
  } else if (e.key === 'End') {
    renderPage(state.totalPages);
  } else if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
    e.preventDefault();
    openSearchPanel();
  } else if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
    e.preventDefault();
    startPrint();
  }
});

// ── Zoom ──────────────────────────────────────────────────────────────────────

btnZoomIn.addEventListener('click', () => {
  state.fitMode = 'none';
  state.scale = Math.min(+(state.scale + 0.25).toFixed(2), 5.0);
  renderPage(state.currentPage);
});

btnZoomOut.addEventListener('click', () => {
  state.fitMode = 'none';
  state.scale = Math.max(+(state.scale - 0.25).toFixed(2), 0.2);
  renderPage(state.currentPage);
});

zoomDisplay.addEventListener('click', () => {
  state.fitMode = 'none';
  state.scale = 1.0;
  renderPage(state.currentPage);
});

btnFitWidth.addEventListener('click', () => {
  state.fitMode = state.fitMode === 'width' ? 'none' : 'width';
  renderPage(state.currentPage);
});

btnFitPage.addEventListener('click', () => {
  state.fitMode = state.fitMode === 'page' ? 'none' : 'page';
  renderPage(state.currentPage);
});

// Re-render on window resize (re-apply fit modes)
let resizeTimer;
window.addEventListener('resize', () => {
  if (!state.pdfDoc) return;
  if (state.fitMode === 'none') return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => renderPage(state.currentPage), 150);
});

// ── Print ─────────────────────────────────────────────────────────────────────

btnPrint.addEventListener('click', startPrint);

async function startPrint() {
  if (!state.pdfDoc) return;

  showLoading(true);
  printContainer.innerHTML = '';

  try {
    for (let i = 1; i <= state.totalPages; i++) {
      const page = await state.pdfDoc.getPage(i);
      const viewport = page.getViewport({ scale: 2.0 }); // high DPI for print

      const printCanvas = document.createElement('canvas');
      printCanvas.width  = viewport.width;
      printCanvas.height = viewport.height;
      const pCtx = printCanvas.getContext('2d');
      await page.render({ canvasContext: pCtx, viewport }).promise;

      const img = new Image();
      img.src = printCanvas.toDataURL('image/png');
      printContainer.appendChild(img);
    }
  } catch (err) {
    console.error('Druckfehler:', err);
    alert('Beim Vorbereiten des Drucks ist ein Fehler aufgetreten.');
    printContainer.innerHTML = '';
    showLoading(false);
    return;
  }

  showLoading(false);
  window.print();

  // Clean up after print dialog closes
  setTimeout(() => { printContainer.innerHTML = ''; }, 3000);
}

// ── Search ────────────────────────────────────────────────────────────────────

btnSearchToggle.addEventListener('click', () => {
  if (searchPanel.classList.contains('hidden')) {
    openSearchPanel();
  } else {
    closeSearchPanel();
  }
});

btnCloseSearch.addEventListener('click', closeSearchPanel);

btnDoSearch.addEventListener('click', performSearch);
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') performSearch();
});

function openSearchPanel() {
  searchPanel.classList.remove('hidden');
  btnSearchToggle.setAttribute('aria-pressed', 'true');
  searchInput.focus();
}

function closeSearchPanel() {
  searchPanel.classList.add('hidden');
  btnSearchToggle.setAttribute('aria-pressed', 'false');
}

async function extractPageText(pageNum) {
  if (state.textCache[pageNum] !== undefined) return state.textCache[pageNum];
  const page = await state.pdfDoc.getPage(pageNum);
  const content = await page.getTextContent();
  const text = content.items.map((item) => item.str).join(' ');
  state.textCache[pageNum] = text;
  return text;
}

async function performSearch() {
  const rawQuery = searchInput.value.trim();
  if (!rawQuery) return;
  if (!state.pdfDoc) return;

  searchStatus.textContent = 'Suche läuft…';
  searchResults.innerHTML  = '';
  state.searchResults = [];
  state.activeResult  = -1;

  const query     = rawQuery;
  const queryLower = query.toLowerCase();
  const results   = [];

  for (let i = 1; i <= state.totalPages; i++) {
    const text      = await extractPageText(i);
    const textLower = text.toLowerCase();
    let pos = textLower.indexOf(queryLower);
    while (pos !== -1) {
      const start   = Math.max(0, pos - 70);
      const end     = Math.min(text.length, pos + query.length + 70);
      const context = text.slice(start, end).replace(/\s+/g, ' ').trim();
      results.push({ page: i, context, matchStart: pos, matchLen: query.length });
      pos = textLower.indexOf(queryLower, pos + 1);
    }
  }

  state.searchResults = results;

  if (results.length === 0) {
    searchStatus.textContent = 'Keine Treffer gefunden.';
    searchResults.innerHTML = '<p class="search-hint">Keine Ergebnisse für <strong>' + escapeHtml(query) + '</strong>.</p>';
    return;
  }

  searchStatus.textContent = results.length === 1
    ? '1 Treffer gefunden'
    : `${results.length} Treffer gefunden`;

  const fragment = document.createDocumentFragment();
  results.forEach((r, idx) => {
    const item = document.createElement('div');
    item.className = 'search-result-item';
    item.setAttribute('role', 'listitem');
    item.setAttribute('tabindex', '0');
    item.setAttribute('aria-label', `Seite ${r.page}`);

    const escapedContext = escapeHtml(r.context);
    const highlightedContext = escapedContext.replace(
      new RegExp(escapeRegExp(escapeHtml(query)), 'gi'),
      (match) => `<mark>${match}</mark>`,
    );

    item.innerHTML = `
      <span class="result-page">Seite ${r.page}</span>
      <span class="result-context">…${highlightedContext}…</span>
    `;

    item.addEventListener('click', () => activateResult(idx));
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activateResult(idx);
      }
    });

    fragment.appendChild(item);
  });
  searchResults.appendChild(fragment);
}

function activateResult(idx) {
  const results = state.searchResults;
  if (idx < 0 || idx >= results.length) return;

  // Deactivate previous
  if (state.activeResult >= 0) {
    const prev = searchResults.children[state.activeResult];
    if (prev) prev.classList.remove('active');
  }

  state.activeResult = idx;
  const item = searchResults.children[idx];
  if (item) {
    item.classList.add('active');
    item.scrollIntoView({ block: 'nearest' });
  }

  renderPage(results[idx].page);
}

function clearSearchResults() {
  searchStatus.textContent = '';
  searchResults.innerHTML  = '<p class="search-hint">Geben Sie einen Begriff ein und klicken Sie auf <strong>Suchen</strong>.</p>';
  state.searchResults = [];
  state.activeResult  = -1;
  searchInput.value   = '';
}

// ── Utilities ─────────────────────────────────────────────────────────────────

function showLoading(visible) {
  if (visible) {
    loadingOverlay.classList.remove('hidden');
  } else {
    loadingOverlay.classList.add('hidden');
  }
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
