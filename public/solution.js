export function hasEnglishSolution(question) {
  return Boolean(question.steps?.en?.length || question.en || question.solutionMarkup || question.richSolution);
}

export function hasHinglishSolution(question) {
  return Boolean(question.steps?.hi?.length || question.hi || question.solutionMarkupHi || question.richSolutionHi);
}

export function hasExplanation(question) {
  return hasEnglishSolution(question)||hasHinglishSolution(question);
}

export function hasWorkedSolution(question) {
  return question.solutionKind!=='guided'&&hasExplanation(question);
}

export function hasBilingualWorkedSolution(question) {
  return question.solutionKind!=='guided'&&hasEnglishSolution(question)&&hasHinglishSolution(question);
}

export function explanationLanguage(question, preference) {
  return hasHinglishSolution(question)&&(preference==='hi'||!hasEnglishSolution(question))?'hi':'en';
}

export function answerLabel(index, question) {
  if (question.responseType === 'integer') return String(index);
  return question.questionImage || question.numberedOptions ? String(index + 1) : String.fromCharCode(65 + index);
}

export function renderExplanation(question, language = 'en') {
  const escape = (value) => value.replace(/[&<>"']/g, (char) =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const key = explanationLanguage(question,language);
  const lang = key==='hi'?'hi-Latn':'en';
  const steps = question.steps?.[key];
  if (key === 'en' && question.solutionMarkup) {
    return `<div class="pyq-rich solution-text" lang="en">${question.solutionMarkup}</div>`;
  }
  if (steps?.length) {
    return `<div class="solution-heading"><strong>Solution</strong><span>Step-by-step</span></div><ol class="worked-steps" lang="${lang}">${steps.map((step,index) => `<li><span class="step-label">Step ${index+1}</span><div class="step-body">${escape(step)}</div></li>`).join('')}</ol>`;
  }
  if (key === 'hi' && question.solutionMarkupHi) {
    return `<div class="pyq-rich solution-text" lang="hi-Latn">${question.solutionMarkupHi}</div>`;
  }
  return question[key] ? `<p class="solution-text" lang="${lang}">${escape(question[key])}</p>` : '';
}
