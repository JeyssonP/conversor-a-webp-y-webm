import { convertImage } from './services/imageConverter.js';
import { convertVideo } from './services/videoConverter.js';

const dropZoneContainer = document.getElementById('drop-zone');
const dropBox = document.getElementById('drop-box');
const fileInput = document.getElementById('file-input');
const uploadFilter = document.getElementById('upload-filter');

const batchPanel = document.getElementById('batch-panel');
const fileListEl = document.getElementById('file-list');
const fileCountEl = document.getElementById('file-count');
const addMoreBtn = document.getElementById('add-more-btn');

const convertActions = document.getElementById('convert-actions');
const convertBtn = document.getElementById('convert-btn');

const downloadActions = document.getElementById('download-actions');
const saveDirBtn = document.getElementById('save-dir-btn');
const clearDoneBtn = document.getElementById('clear-done-btn');

const globalImgFormat = document.getElementById('global-img-format');
const globalVidFormat = document.getElementById('global-vid-format');
const qualitySlider = document.getElementById('quality-slider');
const qualityValue = document.getElementById('quality-value');

let filesData = [];

// Pre-filter logic
function getAcceptString() {
  const filter = uploadFilter.value;
  if(filter === 'images') return 'image/*, .heic, .HEIC, .heif, .HEIF, .jpg, .jpeg, .png, .webp, .gif, .bmp, .tiff, .avif';
  if(filter === 'videos') return 'video/*, .mkv, .mov, .avi, .flv, .wmv, .mp4, .webm';
  return 'image/*, video/*, .heic, .HEIC, .heif, .HEIF, .mkv, .mov, .avi, .flv, .wmv';
}

uploadFilter.addEventListener('change', () => fileInput.accept = getAcceptString());

// Events D&D
dropBox.addEventListener('click', () => { fileInput.accept = getAcceptString(); fileInput.click(); });
addMoreBtn.addEventListener('click', () => { fileInput.accept = getAcceptString(); fileInput.click(); });

dropBox.addEventListener('dragover', (e) => { e.preventDefault(); dropBox.classList.add('drag-active'); });
dropBox.addEventListener('dragleave', () => dropBox.classList.remove('drag-active'));
dropBox.addEventListener('drop', (e) => {
  e.preventDefault();
  dropBox.classList.remove('drag-active');
  handleFiles(e.dataTransfer.files);
});
fileInput.addEventListener('change', (e) => handleFiles(e.target.files));

qualitySlider.addEventListener('input', (e) => qualityValue.textContent = e.target.value + '%');

globalImgFormat.addEventListener('change', syncGlobalFormats);
globalVidFormat.addEventListener('change', syncGlobalFormats);

function syncGlobalFormats() {
    filesData.forEach(item => {
        if(item.status === 'pending') {
            item.targetFormat = isImage(item.file) ? globalImgFormat.value : globalVidFormat.value;
        }
    });
    renderList();
}

function generateId() { return Math.random().toString(36).substr(2, 9); }
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function isImage(f) {
  const exts = ['.heic', '.heif', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.tiff', '.avif'];
  return f.type.startsWith('image/') || exts.some(e => f.name.toLowerCase().endsWith(e));
}

function isVideo(f) {
  const exts = ['.mkv', '.mov', '.avi', '.flv', '.wmv', '.mp4', '.webm'];
  return f.type.startsWith('video/') || exts.some(e => f.name.toLowerCase().endsWith(e));
}

function handleFiles(files) {
  if (!files || files.length === 0) return;
  
  const filter = uploadFilter.value;
  let validFiles = Array.from(files).filter(f => isImage(f) || isVideo(f));
  
  if(filter === 'images') validFiles = validFiles.filter(f => isImage(f));
  if(filter === 'videos') validFiles = validFiles.filter(f => isVideo(f));
  
  if (validFiles.length === 0) {
    alert('No se detectaron archivos válidos según el filtro actual.');
    return;
  }

  validFiles.forEach(f => {
    let defaultFormat = isImage(f) ? globalImgFormat.value : globalVidFormat.value;
    filesData.push({ id: generateId(), file: f, status: 'pending', blob: null, url: null, newSize: null, targetFormat: defaultFormat });
  });

  dropZoneContainer.classList.add('hidden');
  batchPanel.classList.remove('hidden');
  renderList();
}

function removeFile(id) {
  filesData = filesData.filter(fd => fd.id !== id);
  if (filesData.length === 0) {
    dropZoneContainer.classList.remove('hidden');
    batchPanel.classList.add('hidden');
  }
  renderList();
}

function updateItemFormat(id, format) {
    const item = filesData.find(f => f.id === id);
    if(item) item.targetFormat = format;
}

function renderList() {
  fileCountEl.textContent = filesData.length;
  fileListEl.innerHTML = '';
  
  let hasPending = false;
  let hasDone = false;

  filesData.forEach(item => {
    if (item.status === 'pending') hasPending = true;
    if (item.status === 'done') hasDone = true;

    const li = document.createElement('li');
    li.className = 'file-item';
    li.id = `item-${item.id}`;

    // Thumbnail / Icon
    const thumbArea = document.createElement('div');
    thumbArea.className = 'thumbnail';
    if (item.status === 'done' && isImage(item.file)) {
        const img = document.createElement('img');
        img.src = item.url;
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'cover';
        thumbArea.appendChild(img);
    } else if (item.status === 'done' && isVideo(item.file)) {
        const video = document.createElement('video');
        video.src = item.url;
        video.style.width = '100%';
        video.style.height = '100%';
        video.style.objectFit = 'cover';
        thumbArea.appendChild(video);
    } else {
        thumbArea.textContent = isImage(item.file) ? 'IMG' : 'VID';
    }

    // Info
    const infoArea = document.createElement('div');
    infoArea.className = 'file-info';
    const originalSize = formatBytes(item.file.size);
    infoArea.innerHTML = `
      <div class="file-name" title="${item.file.name}">${item.file.name}</div>
      <div class="file-meta">De: ${originalSize} ${item.newSize ? '→ <strong style="color:var(--success)">' + formatBytes(item.newSize) + '</strong>' : ''}</div>
    `;

    // Individual Format Selector
    if (item.status === 'pending') {
        const selDiv = document.createElement('div');
        selDiv.className = 'file-format-selector';
        selDiv.innerHTML = `<label>A:</label>`;
        const select = document.createElement('select');
        select.className = 'styled-select';
        
        const opts = isImage(item.file) 
            ? [{v:'webp', t:'WebP'}, {v:'jpeg', t:'JPEG'}, {v:'png', t:'PNG'}]
            : [{v:'webm', t:'WebM'}, {v:'mp4', t:'MP4'}, {v:'gif', t:'GIF'}];
            
        opts.forEach(o => {
            const opt = document.createElement('option');
            opt.value = o.v; opt.textContent = o.t;
            if (o.v === item.targetFormat) opt.selected = true;
            select.appendChild(opt);
        });
        select.onchange = (e) => updateItemFormat(item.id, e.target.value);
        selDiv.appendChild(select);
        infoArea.appendChild(selDiv);
    } else {
        const selDiv = document.createElement('div');
        selDiv.className = 'file-format-selector';
        selDiv.innerHTML = `<label>Formato: <strong style="color:var(--text-main)">${item.targetFormat.toUpperCase()}</strong></label>`;
        infoArea.appendChild(selDiv);
    }

    // Actions
    const actionArea = document.createElement('div');
    actionArea.className = 'file-status';
    
    if (item.status === 'pending') {
      const rmBtn = document.createElement('button');
      rmBtn.className = 'remove-btn';
      rmBtn.innerHTML = '&times;';
      rmBtn.onclick = () => removeFile(item.id);
      actionArea.appendChild(rmBtn);
    } else if (item.status === 'processing') {
      actionArea.innerHTML = `<span class="status-text" id="status-text-${item.id}">Procesando</span>`;
    } else if (item.status === 'done') {
      const dlBtn = document.createElement('a');
      dlBtn.className = 'dl-btn';
      dlBtn.textContent = 'Descargar';
      dlBtn.href = item.url;
      const lastDotIndex = item.file.name.lastIndexOf('.');
      const baseName = lastDotIndex !== -1 ? item.file.name.substring(0, lastDotIndex) : item.file.name;
      dlBtn.download = `convertido_${baseName}.${item.targetFormat}`;
      actionArea.appendChild(dlBtn);
    } else if (item.status === 'error') {
      actionArea.innerHTML = `<span class="status-text" style="color:var(--danger)">Error</span>`;
    }

    li.appendChild(thumbArea);
    li.appendChild(infoArea);
    li.appendChild(actionArea);
    fileListEl.appendChild(li);
  });

  // UI Master Actions Flexibility
  if (hasPending) {
    convertActions.classList.remove('hidden');
  } else {
    convertActions.classList.add('hidden');
  }

  if (hasDone) {
    downloadActions.classList.remove('hidden');
  } else {
    downloadActions.classList.add('hidden');
  }
}

// Convert logic
convertBtn.addEventListener('click', async () => {
  const isPending = filesData.some(f => f.status === 'pending');
  if(!isPending) return;

  convertBtn.disabled = true;
  convertBtn.innerHTML = "Convirtiendo (espere)...";
  document.querySelectorAll('.file-format-selector select, .remove-btn, #add-more-btn').forEach(el => el.disabled = true);
  
  const quality = parseInt(qualitySlider.value, 10);

  // We only run processing on pending items. If more are added later, re-clicking will only process the new ones.
  for (let i = 0; i < filesData.length; i++) {
    const item = filesData[i];
    if (item.status !== 'pending') continue;

    item.status = 'processing';
    renderList();

    try {
      let result;
      if (isImage(item.file)) {
        result = await convertImage(item.file, item.targetFormat, quality / 100);
      } else {
        result = await convertVideo(item.file, item.targetFormat, quality, (p) => {
          const st = document.getElementById(`status-text-${item.id}`);
          if(st) st.textContent = `${p}%`;
        });
      }
      item.status = 'done';
      item.blob = result.blob;
      item.url = result.url;
      item.newSize = result.size;
    } catch(err) {
      console.error(err);
      item.status = 'error';
    }
    renderList(); // renders intermediate state
  }
  
  convertBtn.disabled = false;
  convertBtn.innerHTML = "Convertir Pendientes";
  document.querySelectorAll('#add-more-btn').forEach(el => el.disabled = false);
  
  // Final render will sort out the buttons automatically (hide convert if 0 pending, show download if > 0 done)
  renderList();
});

// Clear Done files
clearDoneBtn.addEventListener('click', () => {
    filesData = filesData.filter(item => item.status !== 'done');
    if (filesData.length === 0) {
        dropZoneContainer.classList.remove('hidden');
        batchPanel.classList.add('hidden');
    }
    // Rerender will correctly hide downloadActions since hasDone will be false.
    renderList();
});

saveDirBtn.addEventListener('click', async () => {
    try {
        if (!window.showDirectoryPicker) {
            alert("Tu navegador Safari o versión antigua no soporta File System Access API. Debes descargar uno por uno arriba usando el botón verde.");
            return;
        }

        const dirHandle = await window.showDirectoryPicker();
        let successCount = 0;
        for (const item of filesData) {
            if (item.status === 'done' && item.blob) {
                const lastDotIndex = item.file.name.lastIndexOf('.');
                const baseName = lastDotIndex !== -1 ? item.file.name.substring(0, lastDotIndex) : item.file.name;
                const fileName = `conv_${baseName}.${item.targetFormat}`;
                const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
                const writable = await fileHandle.createWritable();
                await writable.write(item.blob);
                await writable.close();
                successCount++;
            }
        }
        alert(`¡Se exportaron exitosamente ${successCount} archivos a la carpeta elegida!`);
    } catch(err) {
        if (err.name !== 'AbortError') alert("Error al guardar en lote. Asegúrate de dar los permisos.");
    }
});
