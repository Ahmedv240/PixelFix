(() => {
  const $ = (selector) => document.querySelector(selector);
  const tool = document.body.dataset.tool;
  if (!tool) return;

  const lang = document.documentElement.lang === 'de' ? 'de' : 'en';
  const copy = {
    de: {
      selected: n => `${n} Datei${n === 1 ? '' : 'en'} ausgewählt`,
      empty: 'Bitte wähle zuerst mindestens ein Bild aus.',
      working: 'Bilder werden verarbeitet …',
      done: n => `${n} Bild${n === 1 ? '' : 'er'} erfolgreich verarbeitet.`,
      error: 'Dieses Bild konnte nicht verarbeitet werden. Bitte prüfe das Format.',
      download: 'Herunterladen',
      original: 'Original',
      result: 'Ergebnis',
      saving: 'Ersparnis',
      noSaving: 'Größere Datei',
      unsupported: 'Dein Browser unterstützt dieses Bildformat nicht.',
      choose: 'Bitte wähle eine Bilddatei aus.',
      cleared: 'Auswahl zurückgesetzt.'
    },
    en: {
      selected: n => `${n} file${n === 1 ? '' : 's'} selected`,
      empty: 'Please select at least one image first.',
      working: 'Processing images …',
      done: n => `${n} image${n === 1 ? '' : 's'} processed successfully.`,
      error: 'This image could not be processed. Please check the file format.',
      download: 'Download',
      original: 'Original',
      result: 'Result',
      saving: 'Saved',
      noSaving: 'Larger file',
      unsupported: 'Your browser does not support this image format.',
      choose: 'Please choose an image file.',
      cleared: 'Selection cleared.'
    }
  }[lang];

  const input = $('#files');
  const output = $('#out');
  const status = $('#status');
  const processButton = $('#process');
  const clearButton = $('#clear-files');
  const downloadAllButton = $('#download-all');
  const dropZone = $('#drop-zone');
  let files = [];
  let generated = [];
  let previewUrls = [];

  const formatBytes = bytes => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };
  const extensionFor = type => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[type] || 'jpg');
  const selectedFormat = file => {
    if (tool === 'strip') return (file.type === 'image/png' || file.type === 'image/webp') ? file.type : 'image/jpeg';
    if (tool === 'resize' && !$('#fmt')) return file.type || 'image/jpeg';
    return $('#fmt')?.value || file.type || 'image/jpeg';
  };

  function cleanupUrls() {
    previewUrls.forEach(url => URL.revokeObjectURL(url));
    previewUrls = [];
    generated.forEach(item => URL.revokeObjectURL(item.url));
    generated = [];
  }

  function renderSelection() {
    cleanupUrls();
    output.innerHTML = '';
    status.textContent = files.length ? copy.selected(files.length) : '';
    processButton.disabled = files.length === 0;
    clearButton.disabled = files.length === 0;
    downloadAllButton.hidden = true;
    files.forEach(file => {
      const li = document.createElement('li');
      const thumb = document.createElement('img');
      const url = URL.createObjectURL(file);
      previewUrls.push(url);
      thumb.src = url;
      thumb.alt = '';
      thumb.className = 'result-thumb';
      const info = document.createElement('div');
      info.className = 'result-info';
      const name = document.createElement('span');
      name.className = 'result-name';
      name.textContent = file.name;
      const detail = document.createElement('span');
      detail.className = 'result-detail';
      detail.textContent = formatBytes(file.size);
      info.append(name, detail);
      li.append(thumb, info);
      output.append(li);
    });
  }

  function acceptFiles(list) {
    const picked = [...list].filter(file => file.type.startsWith('image/'));
    if (!picked.length) {
      status.textContent = copy.choose;
      return;
    }
    files = picked;
    renderSelection();
  }

  input?.addEventListener('change', event => acceptFiles(event.target.files));
  ['dragenter', 'dragover'].forEach(type => dropZone?.addEventListener(type, event => {
    event.preventDefault();
    dropZone.classList.add('dragover');
  }));
  ['dragleave', 'drop'].forEach(type => dropZone?.addEventListener(type, event => {
    event.preventDefault();
    dropZone.classList.remove('dragover');
  }));
  dropZone?.addEventListener('drop', event => acceptFiles(event.dataTransfer.files));

  $('#q')?.addEventListener('input', event => {
    const value = $('#quality-value');
    if (value) value.textContent = `${event.target.value}%`;
  });

  clearButton?.addEventListener('click', () => {
    files = [];
    input.value = '';
    cleanupUrls();
    output.innerHTML = '';
    processButton.disabled = true;
    clearButton.disabled = true;
    downloadAllButton.hidden = true;
    status.textContent = copy.cleared;
  });

  async function processFile(file) {
    if (!('createImageBitmap' in window)) throw new Error('unsupported');
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    let width = bitmap.width;
    let height = bitmap.height;
    const maxWidth = Number($('#w')?.value || 0);
    if (maxWidth > 0 && maxWidth < width) {
      height = Math.round(height * maxWidth / width);
      width = maxWidth;
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('canvas');
    const type = selectedFormat(file);
    if (type === 'image/jpeg') {
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    const quality = tool === 'strip' ? 0.95 : Number($('#q')?.value || 80) / 100;
    const blob = await new Promise(resolve => canvas.toBlob(resolve, type, quality));
    if (!blob || blob.type !== type) throw new Error('unsupported');
    return blob;
  }

  processButton?.addEventListener('click', async () => {
    if (!files.length) {
      status.textContent = copy.empty;
      return;
    }
    cleanupUrls();
    output.innerHTML = '';
    processButton.disabled = true;
    clearButton.disabled = true;
    downloadAllButton.hidden = true;
    status.textContent = copy.working;
    let successCount = 0;

    for (const file of files) {
      const li = document.createElement('li');
      const thumb = document.createElement('img');
      thumb.className = 'result-thumb';
      thumb.alt = '';
      const info = document.createElement('div');
      info.className = 'result-info';
      const name = document.createElement('span');
      name.className = 'result-name';
      name.textContent = file.name;
      const detail = document.createElement('span');
      detail.className = 'result-detail';
      detail.textContent = copy.working;
      info.append(name, detail);
      li.append(thumb, info);
      output.append(li);
      try {
        const blob = await processFile(file);
        const url = URL.createObjectURL(blob);
        generated.push({ url, name: `${file.name.replace(/\.[^.]+$/, '')}-${tool}.${extensionFor(blob.type)}` });
        thumb.src = url;
        const saved = Math.round((1 - blob.size / file.size) * 100);
        detail.textContent = `${copy.original}: ${formatBytes(file.size)} · ${copy.result}: ${formatBytes(blob.size)} · ${saved > 0 ? `${copy.saving} ${saved}%` : copy.noSaving}`;
        const link = document.createElement('a');
        link.href = url;
        link.download = generated[generated.length - 1].name;
        link.className = 'btn small result-download';
        link.textContent = copy.download;
        li.append(link);
        successCount++;
      } catch (error) {
        detail.textContent = error.message === 'unsupported' ? copy.unsupported : copy.error;
      }
    }
    processButton.disabled = false;
    clearButton.disabled = false;
    downloadAllButton.hidden = generated.length === 0;
    status.textContent = successCount ? copy.done(successCount) : copy.error;
  });

  downloadAllButton?.addEventListener('click', () => {
    generated.forEach((item, index) => {
      window.setTimeout(() => {
        const link = document.createElement('a');
        link.href = item.url;
        link.download = item.name;
        document.body.append(link);
        link.click();
        link.remove();
      }, index * 180);
    });
  });
})();
