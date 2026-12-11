/** Hands a downloaded file to the browser to save. */
export function saveBlob(doc: Document, blob: Blob, name: string) {
  const link = doc.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}
