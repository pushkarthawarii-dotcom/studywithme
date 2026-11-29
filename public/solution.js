export function hasExplanation(question) {
  return Boolean(question.steps?.en?.length || question.en || question.solutionMarkup || question.richSolution);
}

export function hasHinglishSolution(question) {
  return Boolean(question.steps?.hi?.length || question.hi);
}

export function answerLabel(index, question) {
  if (question.responseType === 'integer') return String(index);
  return question.questionImage || question.numberedOptions ? String(index + 1) : String.fromCharCode(65 + index);
}

export function renderExplanation(question, language = 'en') {
  const escape = (value) => value.replace(/[&<>"']/g, (char) =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const translated = language === 'hi' && hasHinglishSolution(question);
  const key = translated ? 'hi' : 'en';
  const lang = translated ? 'hi-Latn' : 'en';
  const steps = question.steps?.[key];
  if (key === 'en' && question.solutionMarkup) {
    return `<div class="pyq-rich solution-text" lang="en">${question.solutionMarkup}</div>`;
  }
  if (steps?.length) {
    return `<div class="solution-heading"><strong>Solution</strong><span>Step-by-step</span></div><ol class="worked-steps" lang="${lang}">${steps.map((step,index) => `<li><span class="step-label">Step ${index+1}</span><div class="step-body">${escape(step)}</div></li>`).join('')}</ol>`;
  }
  return question[key] ? `<p class="solution-text" lang="${lang}">${escape(question[key])}</p>` : '';
}
