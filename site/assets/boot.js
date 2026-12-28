/* Applies the saved theme and text size before first paint, so the page does
   not flash the wrong colours or size while app.js loads. Kept in a file so
   the Content-Security-Policy can drop 'unsafe-inline' from script-src. */
try {
  const theme = localStorage.getItem('theme');
  if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;
  const size = localStorage.getItem('textSize');
  if (['112', '125'].includes(size)) document.documentElement.dataset.textSize = size;
} catch (error) {
  // Local storage can be blocked; the defaults are fine.
}
