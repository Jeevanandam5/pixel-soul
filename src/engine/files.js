export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The browser needs the URL a little longer than the click itself.
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
