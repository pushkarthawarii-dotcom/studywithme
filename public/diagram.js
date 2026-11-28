export function diagram(src, alt, action='Enlarge diagram') {
  if (!src) return '';
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  return `<figure class="diagram-figure"><a data-diagram href="${escape(src)}" target="_blank" rel="noopener" aria-label="${escape(action)}"><img class="diagram" src="${escape(src)}" alt="${escape(alt)}"><span class="diagram-action">⊕ ${escape(action)}</span></a></figure>`;
}
