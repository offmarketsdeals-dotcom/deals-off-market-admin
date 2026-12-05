// Typing-safe name capitalisation ("dana imber" -> "Dana Imber"); the server normalises the saved value too.
export const capitalizeWords = (value) =>
  typeof value === 'string' ? value.replace(/(^|[\s\-'’])([a-zà-ɏ])/g, (_, sep, ch) => sep + ch.toUpperCase()) : value
