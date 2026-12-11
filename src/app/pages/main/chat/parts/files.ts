/** What the server accepts (it checks the content too); this only gives early feedback. */
export const FILE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'pdf', 'docx', 'xlsx', 'pptx', 'txt', 'csv'];
export const FILE_ACCEPT = FILE_EXTENSIONS.map((e) => '.' + e).join(',');
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** The reason a file can't be sent, as an i18n key, or null. */
export function fileProblem(file: File): string | null {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!file.name.includes('.') || !FILE_EXTENSIONS.includes(ext)) return 'This file type is not allowed.';
  if (!file.size) return 'The file is empty.';
  if (file.size > MAX_FILE_BYTES) return 'The file is larger than 10 MB.';
  return null;
}

export function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function clock(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
