import type { AvatarConfig } from '../types';

export interface AvatarBodyPalette {
  faceColor: string;
  faceHighlight: string;
  faceLowlight: string;
  bevelColor: string;
  outlineColor: string;
  inkColor: string;
  catchlightColor: string;
  isDarkBody: boolean;
}

export const LOCAL_CUBE_SKIN_STORAGE_KEY = 'cag_local_cube_skin';
const LOCAL_CUBE_SKIN_OWNER_KEY = 'cag_local_cube_skin_owner';

function getActiveSkinProfileId(): string {
  try {
    const rawAuth = localStorage.getItem('cag_account_auth');
    if (rawAuth) {
      const parsed = JSON.parse(rawAuth);
      if (parsed?.profileId && typeof parsed.profileId === 'string') return parsed.profileId;
    }
  } catch {}
  try {
    const rawProf = localStorage.getItem('cag_player_profile');
    if (rawProf) {
      const parsed = JSON.parse(rawProf);
      if (parsed?.id && typeof parsed.id === 'string') return parsed.id;
    }
  } catch {}
  return '';
}

export const SKIN_CUBE_ACCENT = {
  whiteBase: '#ffffff',
  whiteGlossTop: 'rgba(255, 255, 255, 0.44)',
  whiteInnerRim: 'rgba(255, 255, 255, 0.65)',
  orangeBevel: '#ea580c',
  orangeOutline: '#f97316',
  orangeSoftGlow: 'rgba(251, 146, 60, 0.35)',
};

export function isValidCubeSkinDataUrl(src?: string | null): src is string {
  return Boolean(
    src &&
      typeof src === 'string' &&
      /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(src)
  );
}

export function getLocalCubeSkin(): string | undefined {
  try {
    const pid = getActiveSkinProfileId();
    if (pid) {
      const scoped = localStorage.getItem(`${LOCAL_CUBE_SKIN_STORAGE_KEY}_${pid}`);
      if (isValidCubeSkinDataUrl(scoped)) {
        return scoped;
      }
    }
    const owner = localStorage.getItem(LOCAL_CUBE_SKIN_OWNER_KEY) || '';
    if (owner && pid && owner !== pid) {
      return undefined;
    }
    const raw = localStorage.getItem(LOCAL_CUBE_SKIN_STORAGE_KEY);
    if (isValidCubeSkinDataUrl(raw)) {
      return raw;
    }
  } catch {}
  return undefined;
}

export function saveLocalCubeSkin(dataUrl?: string | null): void {
  try {
    const pid = getActiveSkinProfileId();
    if (isValidCubeSkinDataUrl(dataUrl)) {
      if (pid) {
        try {
          localStorage.setItem(`${LOCAL_CUBE_SKIN_STORAGE_KEY}_${pid}`, dataUrl);
          localStorage.setItem(LOCAL_CUBE_SKIN_OWNER_KEY, pid);
        } catch {}
      }
      try {
        localStorage.setItem(LOCAL_CUBE_SKIN_STORAGE_KEY, dataUrl);
      } catch {
        // Keep the active profile's scoped copy if total storage is tight
        if (pid) {
          try {
            localStorage.removeItem(LOCAL_CUBE_SKIN_STORAGE_KEY);
            localStorage.setItem(`${LOCAL_CUBE_SKIN_STORAGE_KEY}_${pid}`, dataUrl);
            localStorage.setItem(LOCAL_CUBE_SKIN_OWNER_KEY, pid);
          } catch {}
        }
      }
    } else {
      if (pid) {
        localStorage.removeItem(`${LOCAL_CUBE_SKIN_STORAGE_KEY}_${pid}`);
      }
      const owner = localStorage.getItem(LOCAL_CUBE_SKIN_OWNER_KEY) || '';
      if (!owner || !pid || owner === pid) {
        localStorage.removeItem(LOCAL_CUBE_SKIN_STORAGE_KEY);
      }
    }
  } catch {}
}

export function stripLocalSkinFromAvatar(avatar: AvatarConfig): AvatarConfig {
  if (!avatar || typeof avatar !== 'object') return avatar;
  if (!('customSkinImg' in avatar) || avatar.customSkinImg === undefined) {
    return avatar;
  }
  const { customSkinImg: _ignored, ...rest } = avatar;
  return rest;
}

export function attachLocalSkinToAvatar(avatar: AvatarConfig): AvatarConfig {
  const localSkin = getLocalCubeSkin();
  if (isValidCubeSkinDataUrl(avatar.customSkinImg)) {
    return avatar;
  }
  if (localSkin) {
    return { ...avatar, customSkinImg: localSkin };
  }
  return stripLocalSkinFromAvatar(avatar);
}

export function processUploadedCubeSkinFile(file: File, targetSize = 192): Promise<string> {
  return new Promise((resolve, reject) => {
    const looksLikeImage =
      Boolean(file) &&
      (file.type.startsWith('image/') ||
        /\.(png|jpe?g|webp|gif|bmp|svg|avif)$/i.test(file.name || ''));
    if (!looksLikeImage) {
      reject(new Error('Please select a valid image file (PNG, JPG, WebP, or GIF).'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('Image file is too large (max 10 MB).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('Could not read the selected image file.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('That image could not be decoded.'));
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          reject(new Error('Image has invalid dimensions.'));
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas is unavailable in this browser.'));
          return;
        }

        // Center-crop square cover fit while preserving transparency for drawn skins (e.g. cow spots)
        const scale = Math.max(targetSize / w, targetSize / h);
        const drawW = w * scale;
        const drawH = h * scale;
        const dx = (targetSize - drawW) / 2;
        const dy = (targetSize - drawH) / 2;
        ctx.clearRect(0, 0, targetSize, targetSize);
        ctx.drawImage(img, dx, dy, drawW, drawH);

        try {
          const outUrl = canvas.toDataURL('image/png');
          resolve(outUrl);
        } catch {
          reject(new Error('Failed to encode cube skin image.'));
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

function parseHexToRgb(hex: string): { r: number; g: number; b: number } {
  const cleaned = (hex || '#ffffff').trim().replace(/^#/, '');
  let full = cleaned;
  if (cleaned.length === 3) {
    full = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return { r: 255, g: 255, b: 255 };
  }
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixRgb(
  a: { r: number; g: number; b: number },
  b: { r: number; g: number; b: number },
  t: number
): { r: number; g: number; b: number } {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

export function getAvatarBodyPalette(hex: string): AvatarBodyPalette {
  const rgb = parseHexToRgb(hex);
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  const isDarkBody = luminance < 0.24;

  // Slightly cool-tinted shadow for whites & saturated colors so the 3D lip matches the tactile glossy cube look
  const shadowTarget = isDarkBody
    ? { r: 8, g: 12, b: 20 }
    : { r: Math.max(0, rgb.r * 0.55 - 12), g: Math.max(0, rgb.g * 0.52 - 14), b: Math.max(0, rgb.b * 0.58 - 6) };

  const bevelRgb = mixRgb(rgb, shadowTarget, isDarkBody ? 0.52 : luminance > 0.85 ? 0.34 : 0.42);
  const lowlightRgb = mixRgb(rgb, shadowTarget, isDarkBody ? 0.2 : 0.14);
  const highlightRgb = mixRgb(rgb, { r: 255, g: 255, b: 255 }, isDarkBody ? 0.22 : 0.34);
  const outlineRgb = mixRgb(rgb, shadowTarget, isDarkBody ? 0.65 : 0.48);

  return {
    faceColor: rgbToHex(rgb.r, rgb.g, rgb.b),
    faceHighlight: rgbToHex(highlightRgb.r, highlightRgb.g, highlightRgb.b),
    faceLowlight: rgbToHex(lowlightRgb.r, lowlightRgb.g, lowlightRgb.b),
    bevelColor: rgbToHex(bevelRgb.r, bevelRgb.g, bevelRgb.b),
    outlineColor:
      luminance > 0.82
        ? 'rgba(100, 116, 139, 0.32)'
        : isDarkBody
        ? 'rgba(255, 255, 255, 0.18)'
        : rgbToHex(outlineRgb.r, outlineRgb.g, outlineRgb.b),
    inkColor: isDarkBody ? '#f1f5f9' : '#162436',
    catchlightColor: isDarkBody ? '#162436' : '#ffffff',
    isDarkBody,
  };
}
