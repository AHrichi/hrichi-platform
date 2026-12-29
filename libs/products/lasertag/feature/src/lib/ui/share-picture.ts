/**
 * Sends a picture the phone's own way, or saves it where that can't be done.
 * Says which of the two happened; closing the phone's sheet is neither.
 */
export async function sharePicture(
  picture: Blob,
  name: string,
  words: { readonly title: string; readonly text: string },
): Promise<'shared' | 'closed' | 'saved'> {
  const file = new File([picture], name, { type: 'image/png' });
  const data = { files: [file], ...words };
  if (navigator.canShare?.(data)) {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'closed';
      }
      // Not allowed here after all: save the picture instead.
    }
  }
  const url = URL.createObjectURL(picture);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'saved';
}
