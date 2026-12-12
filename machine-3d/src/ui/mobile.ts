/** On the stacked mobile layout, scroll the 3D viewport back into view. */
export function revealViewportOnMobile() {
  if (window.innerWidth >= 1024) return;
  document.getElementById('viewport')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
