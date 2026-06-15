// libheif-js es CommonJS + WASM asíncrono, lo inicializamos una sola vez
let libheifReady = null;

async function getLibHeif() {
  if (libheifReady) return libheifReady;
  // El módulo devuelve una Promise que resuelve al objeto con HeifDecoder/HeifImage
  libheifReady = await import('libheif-js').then((m) => {
    const mod = m.default ?? m;
    // Puede ser la instancia directa o una promise
    return mod instanceof Promise ? mod : Promise.resolve(mod);
  });
  return libheifReady;
}

// ─── Decodificar HEIC → ImageData usando libheif-js ─────────────────────────
function decodeHeicToImageData(file) {
  return new Promise(async (resolve, reject) => {
    try {
      const lib = await getLibHeif();
      const buffer = await file.arrayBuffer();
      const data = new Uint8Array(buffer);

      const decoder = new lib.HeifDecoder();
      const items = decoder.decode(data);

      if (!items || items.length === 0) {
        return reject(new Error('No se encontraron imágenes en el archivo HEIC'));
      }

      const image = items[0];
      const width = image.get_width();
      const height = image.get_height();

      const imageDataBuffer = { data: new Uint8ClampedArray(width * height * 4), width, height };

      image.display(imageDataBuffer, (displayData) => {
        if (!displayData) return reject(new Error('libheif: fallo en display()'));
        resolve(new ImageData(displayData.data, displayData.width, displayData.height));
      });
    } catch (e) {
      reject(e);
    }
  });
}

// ─── ImageData → Blob en el formato elegido ───────────────────────────────────
function imageDataToBlob(imageData, format, quality) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = imageData.width;
    canvas.height = imageData.height;
    canvas.getContext('2d').putImageData(imageData, 0, 0);
    const mimeType =
      format === 'webp' ? 'image/webp' :
      format === 'png'  ? 'image/png'  : 'image/jpeg';
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Canvas toBlob failed'))),
      mimeType, quality
    );
  });
}

// ─── Conversión estándar (JPG, PNG, GIF, etc.) ───────────────────────────────
function convertStandard(file, format, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        canvas.getContext('2d').drawImage(img, 0, 0);
        const mimeType =
          format === 'webp' ? 'image/webp' :
          format === 'png'  ? 'image/png'  : 'image/jpeg';
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('Canvas toBlob failed'))),
          mimeType, quality
        );
      };
      img.onerror = () => reject(new Error('Image loading failed'));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error('File reading failed'));
    reader.readAsDataURL(file);
  });
}

// ─── Función principal exportada ─────────────────────────────────────────────
export async function convertImage(file, format, quality) {
  const name = file.name.toLowerCase();
  const isHeic =
    name.endsWith('.heic') ||
    name.endsWith('.heif') ||
    file.type === 'image/heic' ||
    file.type === 'image/heif';

  let blob;

  if (isHeic) {
    // Intento 1: Decodificación nativa (Safari/WebKit en macOS — no requiere WASM)
    const nativeImg = await new Promise((res) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); res(img); };
      img.onerror = () => { URL.revokeObjectURL(url); res(null); };
      img.src = url;
    });

    if (nativeImg) {
      const canvas = document.createElement('canvas');
      canvas.width = nativeImg.width;
      canvas.height = nativeImg.height;
      canvas.getContext('2d').drawImage(nativeImg, 0, 0);
      const mimeType =
        format === 'webp' ? 'image/webp' :
        format === 'png'  ? 'image/png'  : 'image/jpeg';
      blob = await new Promise((res, rej) =>
        canvas.toBlob((b) => (b ? res(b) : rej(new Error('Canvas failed'))), mimeType, quality)
      );
    } else {
      // Intento 2: libheif-js (soporta HEVC 10-bit de cualquier iPhone)
      const imageData = await decodeHeicToImageData(file);
      blob = await imageDataToBlob(imageData, format, quality);
    }
  } else {
    blob = await convertStandard(file, format, quality);
  }

  return { blob, url: URL.createObjectURL(blob), size: blob.size };
}
