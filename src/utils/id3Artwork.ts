export interface ExtractedAudioMeta {
  title?: string;
  artist?: string;
  album?: string;
  artworkDataUrl?: string;
}

function bytesToString(bytes: Uint8Array, encodingByte: number): string {
  try {
    if (encodingByte === 1 || encodingByte === 2) {
      const decoder = new TextDecoder(encodingByte === 1 ? 'utf-16' : 'utf-16be');
      return decoder.decode(bytes).replace(/\0/g, '').trim();
    }
    if (encodingByte === 3) {
      return new TextDecoder('utf-8').decode(bytes).replace(/\0/g, '').trim();
    }
    return new TextDecoder('iso-8859-1').decode(bytes).replace(/\0/g, '').trim();
  } catch {
    return '';
  }
}

function blobToDataUrl(blob: Blob): Promise<string | undefined> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === 'string' ? reader.result : undefined);
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(blob);
  });
}

function findImageMagicOffset(bytes: Uint8Array, startAt = 0): { offset: number; mime: string } | null {
  for (let i = Math.max(0, startAt); i + 4 < bytes.length; i++) {
    // JPEG FF D8 FF
    if (bytes[i] === 0xff && bytes[i + 1] === 0xd8 && bytes[i + 2] === 0xff) {
      return { offset: i, mime: 'image/jpeg' };
    }
    // PNG 89 50 4E 47
    if (
      bytes[i] === 0x89 &&
      bytes[i + 1] === 0x50 &&
      bytes[i + 2] === 0x4e &&
      bytes[i + 3] === 0x47
    ) {
      return { offset: i, mime: 'image/png' };
    }
    // WebP RIFF....WEBP
    if (
      bytes[i] === 0x52 &&
      bytes[i + 1] === 0x49 &&
      bytes[i + 2] === 0x46 &&
      bytes[i + 3] === 0x46 &&
      i + 11 < bytes.length &&
      bytes[i + 8] === 0x57 &&
      bytes[i + 9] === 0x45 &&
      bytes[i + 10] === 0x42 &&
      bytes[i + 11] === 0x50
    ) {
      return { offset: i, mime: 'image/webp' };
    }
  }
  return null;
}

export function canDecodeImageUrl(url: string): Promise<boolean> {
  if (!url) return Promise.resolve(false);
  return new Promise((resolve) => {
    let settled = false;
    const img = new Image();
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(false);
      }
    }, 5000);
    img.onload = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(img.naturalWidth > 16 && img.naturalHeight > 16);
      }
    };
    img.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(false);
      }
    };
    img.referrerPolicy = 'no-referrer';
    img.src = url;
  });
}

/**
 * Cleans messy downloaded filenames (e.g. "01. Kesariya (Brahmastra) 320kbps - PagalWorld.com")
 * into a clean song title for display & movie poster lookup.
 */
export function cleanTrackLabel(raw: string): string {
  return raw
    .replace(/\.[^/.]+$/, '')
    .replace(/^\s*\d{1,3}[\s._-]+(?=[A-Za-z\u0900-\u097F])/, '')
    .replace(
      /\b(pagalworld\S*|pagalnew\S*|mr-?jatt\S*|djjohal\S*|dj-?punjab\S*|songs\.pk|downloadming\S*|raag\.fm|pendujatt\S*|webmusic\S*|wapking\S*|mymp3song\S*|koshalworld\S*|naasongs\S*|sensongs\S*|masstamilan\S*|starmusiq\S*|ringtone|mp3|flac|m4a|aac|wav|\d{2,4}\s*kbps|kbps|official\s*(video|audio|music)?|full\s*(song|video|audio)|lyrical\s*video|hd\s*video|4k)\b/gi,
      ' '
    )
    .replace(/\b[a-z0-9-]+\.(com|in|net|org|co|info|me|fm|pk|se|cc)\b/gi, ' ')
    .replace(/[\[\(]\s*[\]\)]/g, ' ')
    .replace(/[_]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s-]+|[\s-]+$/g, '')
    .trim();
}

/**
 * Renders a crisp 320x320 JPEG poster thumbnail on canvas as a guaranteed non-empty artwork fallback.
 */
export function generateSongThumbnailDataUrl(title: string, artist: string): string {
  const hash = Array.from(`${title}-${artist}`).reduce(
    (acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0,
    7
  );
  const palettes = [
    ['#071436', '#1D4ED8', '#38BDF8'],
    ['#0A102E', '#2563EB', '#60A5FA'],
    ['#091B3A', '#0284C7', '#7DD3FC'],
    ['#0D1640', '#3B82F6', '#38BDF8'],
  ];
  const [c1, c2, c3] = palettes[hash % palettes.length];

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 320, 320);
      grad.addColorStop(0, c1);
      grad.addColorStop(0.65, c2);
      grad.addColorStop(1, c3);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 320, 320);

      // Vinyl rings
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(160, 140, 96, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(5, 10, 24, 0.45)';
      ctx.beginPath();
      ctx.arc(160, 140, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
      ctx.stroke();

      const initials =
        title
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('') || 'SP';

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 44px Outfit, system-ui, sans-serif';
      ctx.fillText(initials, 160, 142);

      // Bottom title strip
      ctx.fillStyle = 'rgba(4, 9, 24, 0.65)';
      ctx.fillRect(0, 244, 320, 76);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
      const shortTitle = title.length > 24 ? `${title.slice(0, 22)}...` : title;
      ctx.fillText(shortTitle, 160, 272);

      ctx.fillStyle = '#93C5FD';
      ctx.font = '500 13px "Plus Jakarta Sans", system-ui, sans-serif';
      const shortArtist = artist.length > 28 ? `${artist.slice(0, 26)}...` : artist;
      ctx.fillText(shortArtist, 160, 298);

      return canvas.toDataURL('image/jpeg', 0.88);
    }
  } catch {
    // Fallback below if canvas unavailable
  }

  return '';
}

/**
 * Extracts embedded cover art & tags from MP3 (ID3v2.2 / v2.3 / v2.4), M4A/MP4 (covr), and FLAC (PICTURE).
 */
export async function extractEmbeddedAudioMeta(file: File): Promise<ExtractedAudioMeta> {
  const meta: ExtractedAudioMeta = {};
  try {
    // First read 64 KB header to inspect exact tag sizes
    const headBuf = await file.slice(0, Math.min(file.size, 65536)).arrayBuffer();
    const headBytes = new Uint8Array(headBuf);

    // 1) ID3v2 (MP3 / AAC / WAV)
    if (
      headBytes.length >= 10 &&
      headBytes[0] === 0x49 &&
      headBytes[1] === 0x44 &&
      headBytes[2] === 0x33
    ) {
      const majorVersion = headBytes[3];
      const tagSize =
        ((headBytes[6] & 0x7f) << 21) |
        ((headBytes[7] & 0x7f) << 14) |
        ((headBytes[8] & 0x7f) << 7) |
        (headBytes[9] & 0x7f);
      const readSize = Math.min(file.size, Math.min(10 + tagSize, 8 * 1024 * 1024));
      const buf = readSize <= headBuf.byteLength ? headBuf : await file.slice(0, readSize).arrayBuffer();
      const bytes = new Uint8Array(buf);
      const view = new DataView(buf);
      const end = Math.min(bytes.length, 10 + tagSize);
      let pos = 10;

      if ((bytes[5] & 0x40) !== 0 && pos + 4 <= end) {
        const extSize = view.getUint32(pos);
        pos += extSize;
      }

      if (majorVersion === 2) {
        // ID3v2.2 uses 3-byte frame IDs and 3-byte frame sizes
        while (pos + 6 <= end) {
          const frameId = String.fromCharCode(bytes[pos], bytes[pos + 1], bytes[pos + 2]);
          if (!/^[A-Z0-9]{3}$/.test(frameId)) break;
          const frameSize = (bytes[pos + 3] << 16) | (bytes[pos + 4] << 8) | bytes[pos + 5];
          pos += 6;
          if (frameSize <= 0 || pos + frameSize > end) break;
          const frameBytes = bytes.subarray(pos, pos + frameSize);

          if (frameId === 'TT2') {
            meta.title = bytesToString(frameBytes.subarray(1), frameBytes[0]);
          } else if (frameId === 'TP1') {
            meta.artist = bytesToString(frameBytes.subarray(1), frameBytes[0]);
          } else if (frameId === 'TAL') {
            meta.album = bytesToString(frameBytes.subarray(1), frameBytes[0]);
          } else if (frameId === 'PIC' && !meta.artworkDataUrl) {
            const magic = findImageMagicOffset(frameBytes, 5);
            if (magic && frameBytes.length - magic.offset >= 512) {
              const candidate = await blobToDataUrl(
                new Blob([frameBytes.subarray(magic.offset)], { type: magic.mime })
              );
              if (candidate && (await canDecodeImageUrl(candidate))) {
                meta.artworkDataUrl = candidate;
              }
            }
          }
          pos += frameSize;
        }
      } else if (majorVersion === 3 || majorVersion === 4) {
        while (pos + 10 <= end) {
          const frameId = String.fromCharCode(
            bytes[pos],
            bytes[pos + 1],
            bytes[pos + 2],
            bytes[pos + 3]
          );
          if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

          const frameSize =
            majorVersion === 4
              ? ((bytes[pos + 4] & 0x7f) << 21) |
                ((bytes[pos + 5] & 0x7f) << 14) |
                ((bytes[pos + 6] & 0x7f) << 7) |
                (bytes[pos + 7] & 0x7f)
              : view.getUint32(pos + 4);

          pos += 10;
          if (frameSize <= 0 || pos + frameSize > end) break;
          const frameBytes = bytes.subarray(pos, pos + frameSize);

          if (frameId === 'TIT2') {
            meta.title = bytesToString(frameBytes.subarray(1), frameBytes[0]);
          } else if (frameId === 'TPE1') {
            meta.artist = bytesToString(frameBytes.subarray(1), frameBytes[0]);
          } else if (frameId === 'TALB') {
            meta.album = bytesToString(frameBytes.subarray(1), frameBytes[0]);
          } else if (frameId === 'APIC' && !meta.artworkDataUrl) {
            const magic = findImageMagicOffset(frameBytes, 3);
            if (magic && frameBytes.length - magic.offset >= 512) {
              const candidate = await blobToDataUrl(
                new Blob([frameBytes.subarray(magic.offset)], { type: magic.mime })
              );
              if (candidate && (await canDecodeImageUrl(candidate))) {
                meta.artworkDataUrl = candidate;
              }
            }
          }
          pos += frameSize;
        }
      }
    } else if (
      // 2) FLAC ("fLaC" magic + METADATA_BLOCK_PICTURE type 6)
      headBytes.length >= 8 &&
      headBytes[0] === 0x66 &&
      headBytes[1] === 0x4c &&
      headBytes[2] === 0x61 &&
      headBytes[3] === 0x43
    ) {
      const readSize = Math.min(file.size, 6 * 1024 * 1024);
      const buf = readSize <= headBuf.byteLength ? headBuf : await file.slice(0, readSize).arrayBuffer();
      const bytes = new Uint8Array(buf);
      let pos = 4;
      while (pos + 4 <= bytes.length) {
        const header = bytes[pos];
        const isLast = (header & 0x80) !== 0;
        const blockType = header & 0x7f;
        const blockLen = (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3];
        pos += 4;
        if (pos + blockLen > bytes.length) break;
        if (blockType === 6 && !meta.artworkDataUrl) {
          const blockBytes = bytes.subarray(pos, pos + blockLen);
          const magic = findImageMagicOffset(blockBytes, 8);
          if (magic && blockBytes.length - magic.offset >= 512) {
            const candidate = await blobToDataUrl(
              new Blob([blockBytes.subarray(magic.offset)], { type: magic.mime })
            );
            if (candidate && (await canDecodeImageUrl(candidate))) {
              meta.artworkDataUrl = candidate;
            }
          }
        }
        pos += blockLen;
        if (isLast) break;
      }
    } else {
      // 3) MP4 / M4A ('covr' atom)
      const mp4Buf =
        file.size <= 4 * 1024 * 1024
          ? await file.arrayBuffer()
          : await file.slice(0, 4 * 1024 * 1024).arrayBuffer();
      const mp4Bytes = new Uint8Array(mp4Buf);
      const mp4View = new DataView(mp4Buf);

      for (let i = 0; i + 20 < mp4Bytes.length; i++) {
        if (
          mp4Bytes[i] === 0x63 &&
          mp4Bytes[i + 1] === 0x6f &&
          mp4Bytes[i + 2] === 0x76 &&
          mp4Bytes[i + 3] === 0x72
        ) {
          if (
            i + 16 < mp4Bytes.length &&
            mp4Bytes[i + 8] === 0x64 &&
            mp4Bytes[i + 9] === 0x61 &&
            mp4Bytes[i + 10] === 0x74 &&
            mp4Bytes[i + 11] === 0x61
          ) {
            const dataAtomSize = mp4View.getUint32(i + 4);
            const imgStart = i + 20;
            const imgEnd = Math.min(mp4Bytes.length, i + 4 + dataAtomSize);
            if (imgEnd > imgStart) {
              const imgSlice = mp4Bytes.subarray(imgStart, imgEnd);
              const magic = findImageMagicOffset(imgSlice, 0);
              const sliced = imgSlice.subarray(magic ? magic.offset : 0);
              if (sliced.length >= 512) {
                const candidate = await blobToDataUrl(
                  new Blob([sliced], {
                    type: magic ? magic.mime : 'image/jpeg',
                  })
                );
                if (candidate && (await canDecodeImageUrl(candidate))) {
                  meta.artworkDataUrl = candidate;
                }
              }
            }
          }
          break;
        }
      }
    }
  } catch {
    // Gracefully fallback if file header is non-standard
  }

  if (meta.title) meta.title = cleanTrackLabel(meta.title) || meta.title;
  if (meta.artist) meta.artist = cleanTrackLabel(meta.artist) || meta.artist;
  if (meta.album) meta.album = cleanTrackLabel(meta.album) || meta.album;

  return meta;
}
