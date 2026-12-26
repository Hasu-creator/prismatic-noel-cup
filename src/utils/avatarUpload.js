export const DEFAULT_AVATAR_IMAGE = '/landing/img/default-avatar.png';
export const MAX_AVATAR_INPUT_BYTES = 10 * 1024 * 1024;
export const DEFAULT_AVATAR_SIZE = 256;
export const DEFAULT_AVATAR_QUALITY = 0.82;

const MAX_DATA_URL_LENGTH = 120_000;
const FALLBACK_QUALITY = 0.68;

/**
 * Kiểm tra đường dẫn có phải ảnh linh thú cũ (đã xóa khỏi dự án) hay không.
 */
export function isLegacyMascotAvatar(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    /mascot-(choncc|pengu|poro|aoshin)/i.test(trimmed) ||
    /\/mascot-[^/]+\.(png|webp|jpe?g)/i.test(trimmed)
  );
}

/**
 * Chuẩn hóa giá trị avatar (chuỗi URL/Data URL hợp lệ hoặc null; chặn ảnh linh thú cũ).
 */
export function normalizeAvatarValue(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || isLegacyMascotAvatar(trimmed)) return null;
  return trimmed;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh đã chọn.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Tệp ảnh không hợp lệ hoặc bị hỏng.'));
    img.src = src;
  });
}

/**
 * Cắt vuông ở giữa, resize và nén ảnh trên trình duyệt thành Data URL nhẹ (WebP/JPEG).
 */
export async function compressAvatarFile(
  file,
  { size = DEFAULT_AVATAR_SIZE, quality = DEFAULT_AVATAR_QUALITY } = {}
) {
  if (!file) {
    throw new Error('Chưa chọn tệp ảnh.');
  }
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh (PNG, JPG, WebP...).');
  }
  if (file.size > MAX_AVATAR_INPUT_BYTES) {
    throw new Error('Ảnh quá lớn. Vui lòng chọn ảnh tối đa 10MB.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;
  if (!srcWidth || !srcHeight) {
    throw new Error('Không xác định được kích thước ảnh.');
  }

  const side = Math.min(srcWidth, srcHeight);
  const sx = (srcWidth - side) / 2;
  const sy = (srcHeight - side) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

  let output = canvas.toDataURL('image/webp', quality);
  const mimeType = output.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
  if (mimeType === 'image/jpeg') {
    output = canvas.toDataURL('image/jpeg', quality);
  }

  if (output.length > MAX_DATA_URL_LENGTH) {
    output = canvas.toDataURL(mimeType, FALLBACK_QUALITY);
  }

  return output;
}

const dualAvatarCache = new Map();

/**
 * Tạo key cache duy nhất cho cặp avatar 2 tuyển thủ chung đội.
 * Nếu cả 2 đều chưa có avatar thì trả về null (hiển thị 1 ảnh Thủy Thần duy nhất).
 * Nếu chỉ 1 người có avatar thì ghép với ảnh Thủy Thần mặc định ở nửa còn lại.
 */
export function getDualAvatarKey(avatar1, avatar2) {
  const a1 = normalizeAvatarValue(avatar1);
  const a2 = normalizeAvatarValue(avatar2);
  if (!a1 && !a2) return null;
  const left = a1 || DEFAULT_AVATAR_IMAGE;
  const right = a2 || DEFAULT_AVATAR_IMAGE;
  return `${left}||${right}`;
}

/**
 * Lấy ảnh ghép team đã có trong cache.
 */
export function getCachedDualTeamAvatar(avatar1, avatar2) {
  const key = getDualAvatarKey(avatar1, avatar2);
  if (!key) return null;
  return dualAvatarCache.get(key) || null;
}

/**
 * Tự động ghép 2 ảnh đại diện thành 1 ảnh team vuông chia đôi chéo nhẹ với đường chỉ vàng kim.
 * Nếu chỉ 1 tuyển thủ có ảnh, nửa còn lại tự điền bằng ảnh Thủy Thần mặc định.
 */
export async function composeTeamAvatar(
  avatar1,
  avatar2,
  { size = DEFAULT_AVATAR_SIZE, quality = DEFAULT_AVATAR_QUALITY } = {}
) {
  const a1 = normalizeAvatarValue(avatar1);
  const a2 = normalizeAvatarValue(avatar2);
  if (!a1 && !a2) return null;

  const left = a1 || DEFAULT_AVATAR_IMAGE;
  const right = a2 || DEFAULT_AVATAR_IMAGE;
  const key = `${left}||${right}`;
  if (dualAvatarCache.has(key)) {
    return dualAvatarCache.get(key);
  }

  const [img1, img2] = await Promise.all([loadImage(left), loadImage(right)]);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const topX = Math.round(size * 0.54);
  const bottomX = Math.round(size * 0.46);

  const drawHalf = (img, points, targetCenterX) => {
    ctx.save();
    ctx.beginPath();
    points.forEach(([px, py], idx) => {
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.clip();

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const side = Math.min(w, h);
    const sx = (w - side) / 2;
    const sy = (h - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, targetCenterX - size / 2, 0, size, size);
    ctx.restore();
  };

  drawHalf(
    img1,
    [
      [0, 0],
      [topX, 0],
      [bottomX, size],
      [0, size],
    ],
    size * 0.25
  );

  drawHalf(
    img2,
    [
      [topX, 0],
      [size, 0],
      [size, size],
      [bottomX, size],
    ],
    size * 0.75
  );

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(topX, 0);
  ctx.lineTo(bottomX, size);
  ctx.strokeStyle = 'rgba(6, 24, 22, 0.78)';
  ctx.lineWidth = Math.max(4, Math.round(size * 0.024));
  ctx.stroke();

  const dividerGrad = ctx.createLinearGradient(topX, 0, bottomX, size);
  dividerGrad.addColorStop(0, '#fff2c2');
  dividerGrad.addColorStop(0.5, '#e9c27a');
  dividerGrad.addColorStop(1, '#b87b28');
  ctx.beginPath();
  ctx.moveTo(topX, 0);
  ctx.lineTo(bottomX, size);
  ctx.strokeStyle = dividerGrad;
  ctx.lineWidth = Math.max(2, Math.round(size * 0.012));
  ctx.stroke();
  ctx.restore();

  let output = canvas.toDataURL('image/webp', quality);
  if (!output.startsWith('data:image/webp')) {
    output = canvas.toDataURL('image/jpeg', quality);
  }

  dualAvatarCache.set(key, output);
  return output;
}
