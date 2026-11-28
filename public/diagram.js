export function diagram(src, alt) {
  if (!src) return '';
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  return `<figure class="diagram-figure"><a data-diagram href="${escape(src)}" target="_blank" rel="noopener" aria-label="Enlarge diagram"><img class="diagram" src="${escape(src)}" alt="${escape(alt)}"><span class="diagram-action">⊕ Enlarge diagram</span></a></figure>`;
}
