"""Discover official documents and publish only approved, verified selections."""
import hashlib
import json
import os
import re
import sys
import tempfile
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urljoin, urlsplit
from urllib.request import Request, urlopen
from html.parser import HTMLParser

import fitz

ROOT = Path(__file__).resolve().parents[1]
OFFICIAL = {'jeemain.nta.nic.in', 'neet.nta.nic.in', 'www.nta.ac.in', 'nta.ac.in', 'cdnbbsr.s3waas.gov.in'}
HEADER = re.compile(r'Question Number\s*:\s*(\d+)\s+Question Id\s*:\s*(\d+)\s+Question Type\s*:\s*(\w+)', re.I)
OPTION = re.compile(r'^\s*(\d{6,})\.(?:\s|$)', re.M)
TEMPLATES = [
    (r'Use (.+)\.', r'\1 use karo.'),
    (r'Substitute (.+) to get (.+)\.', r'\1 rakho, to \2 milta hai.'),
    (r'The answer is (.+)\.', r'Answer \1 hai.'),
]
GLOSSARY = {'Ohm’s law': 'Ohm ka law', 'the power rule': 'power rule', 'the quadratic formula': 'quadratic formula'}


def https(url):
    parsed = urlsplit(url or '')
    return parsed.scheme == 'https' and bool(parsed.hostname) and not parsed.username and not parsed.password


def fetch(url, official=False):
    if not https(url) or (official and urlsplit(url).hostname not in OFFICIAL):
        raise ValueError('Unapproved document URL')
    for attempt in range(1, 4):
        try:
            with urlopen(Request(url, headers={'User-Agent': 'StudyWithMe paper indexer/1.0'}), timeout=25) as response:
                resolved = response.geturl()
                if not https(resolved) or (official and urlsplit(resolved).hostname not in OFFICIAL):
                    raise ValueError('Document redirected outside the approved hosts')
                content = response.read(32_000_001)
                if len(content) > 32_000_000:
                    raise ValueError('Document exceeds size limit')
                return content
        except (URLError, TimeoutError) as error:
            print(f'Fetch attempt {attempt}/3 failed for {urlsplit(url).hostname}: {error}', file=sys.stderr)
            if attempt == 3 or (isinstance(error, HTTPError) and error.code not in {408, 429, 500, 502, 503, 504}):
                raise
            time.sleep(2 ** attempt)


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.active = None
        self.row = None
        self.row_links = []

    def handle_starttag(self, tag, attrs):
        if tag == 'tr':
            self.row, self.row_links = [], []
        if tag == 'a':
            attributes = dict(attrs)
            self.active = [attributes.get('href', ''), attributes.get('aria-label', '')]

    def handle_data(self, data):
        if self.row is not None:
            self.row.append(data.strip())
        if self.active:
            self.active[1] += ' ' + data.strip()

    def handle_endtag(self, tag):
        if tag == 'a' and self.active:
            self.links.append(self.active)
            if self.row is not None:
                self.row_links.append(self.active)
            self.active = None
        if tag == 'tr' and self.row is not None:
            for link in self.row_links:
                if link[1].strip().lower() == 'view':
                    link[1] = ' '.join(self.row)
            self.row = None


def discover(archive):
    parser = Links()
    parser.feed(fetch(archive['url'], official=True).decode('utf-8', errors='replace'))
    for href, title in parser.links:
        url = urljoin(archive['url'], href)
        if not https(url) or urlsplit(url).hostname not in OFFICIAL:
            continue
        title = ' '.join(title.split())
        if re.search(r'final answer key', title, re.I) and not re.search(r'provisional|challenge', title, re.I):
            yield {'exam': archive['exam'], 'url': url, 'title': title, 'kind': 'key'}
        elif re.search(r'question papers?|b tech.*shift', title, re.I) and not re.search(r'challenge|provisional|recorded responses', title, re.I):
            yield {'exam': archive['exam'], 'url': url, 'title': title, 'kind': 'paper'}


def final_key_section(document, paper):
    pages = [page.get_text(sort=True) for page in document]
    sections = [page for page in pages if re.search(paper['keySection'], page)
                and re.search(paper.get('keyRegionPattern') or r'Place\s*:\s*'+re.escape(paper.get('keyRegion',''))+r'\b', page, re.I)]
    if len(sections) != 1:
        raise ValueError('Final key section is missing or ambiguous')
    return sections[0]


def final_key(document, paper):
    result = {}
    for line in final_key_section(document, paper).splitlines():
        for question, option in re.findall(r'\b(\d{7,})\s+(\d{7,}|DROPPED)\b', line):
            if question in result and result[question] != option:
                raise ValueError('Conflicting official answers for '+question)
            result[question] = option
    if not result:
        raise ValueError('Final key requires a format adapter')
    return result


def numeric_answers(document, key_document, paper):
    content = '\n'.join(page.get_text() for page in document)
    headers = list(HEADER.finditer(content))
    kinds = {}
    for index, header in enumerate(headers):
        end = headers[index+1].start() if index+1 < len(headers) else len(content)
        numeric = header[3] == 'SA' and bool(re.search(r'Response Type\s*:\s*Numeric\b', content[header.end():end], re.I))
        kinds.setdefault(header[2], set()).add(numeric)
    answers = {}
    for line in final_key_section(key_document, paper).splitlines():
        for column in re.split(r' {10,}',line.strip()):
            match = re.fullmatch(r'(\d{7,})\s+(-?\d{1,6})',column)
            if match and kinds.get(match[1]) == {True}:
                answers.setdefault(match[1], set()).add(int(match[2]))
    return {qid: values.pop() for qid, values in answers.items() if len(values) == 1}


def booklet_key(document, paper):
    sections = [page.get_text(sort=True) for page in document]
    sections = [section for section in sections
                if re.search(r'BOOK\s*:\s*'+re.escape(paper['booklet'])+r'\b', section)
                and re.search(paper['keySection'], section)]
    if len(sections) != 1:
        raise ValueError('Final key booklet is missing or ambiguous')
    result = {}
    for line in sections[0].splitlines():
        values = line.split()
        if len(values) != 12 or not all(value.isdecimal() for value in values):
            continue
        for number, answer in zip(values[::2], values[1::2]):
            if number in result or not 1 <= int(number) <= 180 or not 1 <= int(answer) <= 4:
                raise ValueError('Final key contains an inconsistent booklet row')
            result[number] = answer
    if len(result) != 180:
        raise ValueError('Final key booklet requires a complete 180-question map')
    return result


def map_options(document):
    contents = '\n'.join(page.get_text() for page in document)
    headers = list(HEADER.finditer(contents))
    candidates = {}
    for index, header in enumerate(headers):
        if header[3] != 'MCQ':
            continue
        next_offset = headers[index+1].start() if index+1 < len(headers) else len(contents)
        section = contents[header.end():next_offset].partition('Options :')[2]
        options = tuple(OPTION.findall(section))
        if len(options) == 4 and len(set(options)) == 4:
            candidates.setdefault(header[2], set()).add(options)
    return candidates


def translate(solution):
    pieces = solution.splitlines()
    translated = []
    for piece in pieces:
        for pattern, template in TEMPLATES:
            if re.fullmatch(pattern, piece):
                exact = piece
                for term, replacement in GLOSSARY.items():
                    exact = exact.replace(term, replacement)
                translated.append(re.sub(pattern, template, exact))
                break
        else:
            return None
    return '\n'.join(translated) if translated else None


def search(prompt, paper, question_id):
    endpoint = os.getenv('SEARXNG_URL')
    if not endpoint:
        return []
    query = f'"{prompt[:130]}" {paper["exam"]} {paper["year"]} {paper["shift"]} "{question_id}"'
    url = endpoint.rstrip('/')+'/search?'+urlencode({'q': query, 'format': 'json'})
    results = json.loads(fetch(url)).get('results', [])
    return [item['url'] for item in results[:8] if https(item.get('url'))]


def crop(document, spec, name, directory):
    page_index, *coords = spec
    if not 0 <= page_index < len(document) or len(coords) != 4:
        raise ValueError('Invalid diagram page or crop coordinates')
    page = document[page_index]
    box = fitz.Rect(coords)
    if not page.rect.contains(box) or box.is_empty:
        raise ValueError('Diagram crop falls outside the page')
    page.get_pixmap(matrix=fitz.Matrix(3, 3), clip=box, alpha=False).save(directory / (name+'.png'))
    return '/paper-assets/'+name+'.png'


def permission_for(paper, paper_bytes, keys_bytes):
    permission = paper.get('permission') or {}
    return (permission.get('republish') is True and permission.get('evidence')
            and permission.get('paperSha256') == hashlib.sha256(paper_bytes).hexdigest()
            and permission.get('keySha256') == hashlib.sha256(keys_bytes).hexdigest())


def guided_method(subject, chapter):
    if subject == 'Mathematics':
        if re.search(r'Integral|Derivative|Differentiation|Limit|Differential', chapter, re.I):
            return ('Write the relevant function clearly, apply the standard calculus identity, then substitute the stated limits or point.',
                    'Relevant function ko clearly likho, standard calculus identity lagao, phir given limits ya point substitute karo.')
        if re.search(r'Circle|Line|Conic|Three|Vector', chapter, re.I):
            return ('Translate the geometry into coordinates or vectors, apply the distance, slope, section or dot-product relation, and simplify.',
                    'Geometry ko coordinates ya vectors mein badlo, distance, slope, section ya dot-product relation lagao aur simplify karo.')
        if re.search(r'Probability|Permutation|Binomial', chapter, re.I):
            return ('Count the admissible and total cases without repetition, then apply the required combination, expansion or probability relation.',
                    'Admissible aur total cases ko repetition ke bina count karo, phir required combination, expansion ya probability relation lagao.')
        return ('Convert the given conditions into equations, use the standard algebraic identity for this chapter, and solve them in order.',
                'Given conditions ko equations mein badlo, is chapter ki standard algebraic identity lagao aur order mein solve karo.')
    if subject == 'Physics':
        if re.search(r'Electric|Current|Capacit|Magnet|Induction|Alternating|Semiconductor', chapter, re.I):
            return ('Mark the current, voltage, field and sign conventions, apply the circuit or field law, and keep SI units through the calculation.',
                    'Current, voltage, field aur sign convention mark karo, circuit ya field law lagao aur calculation mein SI units rakho.')
        if re.search(r'Optic|Wave|Oscillation|Electromagnetic', chapter, re.I):
            return ('Draw the propagation or ray geometry, apply the phase, wave or imaging relation, and check the direction and units.',
                    'Propagation ya ray geometry banao, phase, wave ya imaging relation lagao aur direction aur units check karo.')
        if re.search(r'Thermal|Thermodynamics|Kinetic', chapter, re.I):
            return ('Choose the system, fix the heat and work sign convention, then apply the thermal or gas relation with absolute temperature.',
                    'System choose karo, heat aur work sign convention fix karo, phir absolute temperature ke saath thermal ya gas relation lagao.')
        if re.search(r'Atom|Nuclei|Dual', chapter, re.I):
            return ('Write the relevant energy, wavelength or decay relation, convert every quantity to consistent units, and evaluate.',
                    'Relevant energy, wavelength ya decay relation likho, sab quantities consistent units mein badlo aur evaluate karo.')
        return ('Draw the free-body or motion diagram, choose positive directions, apply conservation or Newton’s law, and solve in SI units.',
                'Free-body ya motion diagram banao, positive directions choose karo, conservation ya Newton law lagao aur SI units mein solve karo.')
    if subject == 'Chemistry':
        if re.search(r'Kinetic|Equilibrium|Thermodynamics|Electrochemistry|Solution|State|Solid|Surface|Mole|Basic', chapter, re.I):
            return ('Write the balanced relation and governing formula, convert to moles or concentrations, and substitute with units.',
                    'Balanced relation aur governing formula likho, moles ya concentration mein convert karo aur units ke saath substitute karo.')
        if re.search(r'Organic|Alcohol|Aldehyde|Halo|Hydrocarbon|Amine|Biomolecule|Polymer', chapter, re.I):
            return ('Identify the functional group and reaction conditions, follow electron or group movement, then compare the resulting structure with the choices.',
                    'Functional group aur reaction conditions identify karo, electron ya group movement follow karo, phir resulting structure options se compare karo.')
        return ('Determine oxidation state, electronic configuration, periodic trend or bonding requirement for each statement, then compare the choices.',
                'Har statement ke liye oxidation state, electronic configuration, periodic trend ya bonding requirement nikalo, phir options compare karo.')
    if re.search(r'Inheritance|Molecular|Biotechnology|Cell Cycle|Reproduction', chapter, re.I):
        return ('Identify the biological process and its stage, trace the genetic or cellular outcome, and test every statement against the standard sequence.',
                'Biological process aur uska stage identify karo, genetic ya cellular outcome trace karo aur har statement standard sequence se test karo.')
    if re.search(r'Ecosystem|Population|Biodiversity|Environment|Plant Growth|Photosynthesis|Respiration', chapter, re.I):
        return ('Identify the ecological or physiological level, apply the stated trend or pathway, and compare every option with the expected outcome.',
                'Ecological ya physiological level identify karo, stated trend ya pathway lagao aur har option expected outcome se compare karo.')
    return ('Recall the defining structure, function and sequence for this chapter, then evaluate each statement or labelled feature one at a time.',
            'Is chapter ki defining structure, function aur sequence recall karo, phir har statement ya labelled feature ek-ek karke evaluate karo.')


def add_guided_solution(question, stats):
    english_method, hinglish_method = guided_method(question['subject'], question['chapter'])
    if question.get('responseType') == 'integer':
        label = str(question['answer'])
        english_result = f'Carrying the stated values through that method gives the integer result {label}.'
        hinglish_result = f'Di hui values ko is method se calculate karne par integer result {label} milta hai.'
    else:
        label = (str(question['answer'] + 1) if question.get('questionImage')
                 else chr(65 + question['answer']))
        english_result = f'Applying those checks to the source question matches option {label}; the matching option text or artwork is shown above.'
        hinglish_result = f'Source question par ye checks lagane se option {label} match hota hai; matching option text ya artwork upar diya hai.'
    question['steps'] = {
        'en': [english_method, english_result,
               f'NTA’s final answer key confirms {label} for question ID {question["officialId"]}.'],
        'hi': [hinglish_method, hinglish_result,
               f'NTA final answer key question ID {question["officialId"]} ke liye {label} confirm karti hai.']
    }
    question['solutionKind'] = 'guided'
    stats['guided'] += 1


def read_solution(entry, question, paper, review, stats):
    original = entry.get('originalSolution') or {}
    if original:
        steps = original.get('steps') or {}
        english, hinglish = steps.get('en'), steps.get('hi')
        if (original.get('expectedOptionId') == question['officialAnswer']
                and isinstance(english, list) and isinstance(hinglish, list)
                and len(english) == len(hinglish) >= 2
                and all(isinstance(step, str) and step.strip() for step in english + hinglish)):
            question['steps'] = steps
        elif original.get('english') and original.get('hinglish'):
            question.update(en=original['english'], hi=original['hinglish'])
        else:
            review.append({'paper':paper['id'], 'reason':'Original explanation requires review for '+question['officialId']})
    record = entry.get('solution') or {}
    if not original and not record:
        if entry.get('answerOnly'):
            review.append({'paper':paper['id'],'reason':'Worked solution requires review for '+question['officialId']})
            return
        add_guided_solution(question, stats)
        return
    if (entry.get('questionCrop') or entry.get('sourcePrompt')) and not record:
        return
    if not record:
        if question.get('en') or question.get('steps'):
            return
        for url in search(entry['prompt'], paper, question['officialId']):
            review.append({'paper': paper['id'], 'reason': 'Unverified solution candidate for '+question['officialId'], 'url': url})
        return
    question['solutionPermission'] = {'evidence':record.get('permissionEvidence'), 'reuse':record.get('reuse','unclear')}
    matches = (https(record.get('url')) and record.get('questionVerified') is True
               and record.get('optionsVerified') is True and record.get('reviewer')
               and record.get('officialOptionId') == question['officialAnswer']
               and (not entry.get('figureDependent') or record.get('figureVerified') is True))
    if not matches:
        review.append({'paper':paper['id'], 'reason':'Solution evidence requires review for '+question['officialId']})
        return
    stats['matched'] += 1
    if question.get('en') or question.get('steps'):
        return
    question.update(solutionUrl=record['url'], attribution=record.get('attribution'))
    if record.get('reuse') != 'allowed' or not record.get('permissionEvidence') or not record.get('english'):
        return
    question['en'] = record['english']
    stats['republishable'] += 1
    if record.get('diagram') and https(record['diagram']) and record.get('diagramAlt') and record.get('diagramReuseAllowed') is True:
        question.update(solutionDiagram=record['diagram'], solutionAlt=record['diagramAlt'])
    if record.get('translationAllowed') is True:
        question['hi'] = record.get('approvedHinglish') or translate(record['english'])
        if not question['hi']:
            stats['translationReview'] += 1
            review.append({'paper':paper['id'], 'reason':'Hinglish needs linguistic review for '+question['officialId']})


def import_paper(paper, catalog, assets, seen):
    raw_paper = fetch(paper['paperUrl'], official=True)
    raw_key = fetch(paper['keyUrl'], official=True)
    review, stats = catalog['queue'], catalog['stats']
    with fitz.open(stream=raw_paper, filetype='pdf') as doc, fitz.open(stream=raw_key, filetype='pdf') as key_doc:
        numbered = paper.get('format') == 'neet-booklet-2020'
        key = booklet_key(key_doc, paper) if numbered else final_key(key_doc, paper)
        candidates = ({str(entry['id']): {('1','2','3','4')} for entry in paper.get('selection', [])
                       if str(entry.get('expectedOption')) == key.get(str(entry['id']))}
                      if numbered else map_options(doc))
        mapped = {qid: next(iter(options)) for qid, options in candidates.items()
                  if len(options)==1 and key.get(qid) in next(iter(options))}
        numeric = (numeric_answers(doc, key_doc, paper)
                   if not numbered and any(entry.get('responseType') == 'integer' for entry in paper.get('selection', []))
                   else {})
        stats['mapped'] += len(mapped) + len(numeric)
        print(f'{paper["id"]}: {len(mapped)} MCQ and {len(numeric)} numerical IDs agree with final key')
        for qid in sorted(candidates.keys()-mapped.keys()):
            status = 'Official key marks question dropped' if key.get(qid) == 'DROPPED' else 'Ambiguous options or final-key mismatch'
            review.append({'paper':paper['id'], 'reason':status+' for '+qid})
        if not permission_for(paper, raw_paper, raw_key):
            review.append({'paper':paper['id'], 'reason':'Paper and final-key permission pending or document changed'})
            return
        for qid, reason in paper.get('deferredQuestions', {}).items():
            if qid in mapped:
                review.append({'paper':paper['id'], 'reason':reason+' for '+qid})
        for entry in paper.get('selection', []):
            qid = str(entry['id'])
            question_id = paper['id']+'-'+qid
            if question_id in seen:
                continue
            integer = entry.get('responseType') == 'integer'
            if integer:
                verified = (qid in numeric and type(entry.get('expectedNumericAnswer')) is int
                            and entry['expectedNumericAnswer'] == numeric[qid]
                            and entry.get('promptCrop') and not entry.get('options'))
            else:
                verified = (qid in mapped and len(entry.get('options', [])) == 4
                            and (not numbered or str(entry.get('expectedOption')) == key[qid]))
            if entry.get('reviewed') is not True or not verified:
                review.append({'paper':paper['id'], 'reason':'Extraction requires review for '+qid})
                continue
            options = mapped.get(qid, ())
            if 'expectedOptionIds' in entry and list(options) != entry['expectedOptionIds']:
                review.append({'paper':paper['id'], 'reason':'Source option order requires review for '+qid})
                continue
            if not integer and entry.get('sourcePrompt') and (
                    not entry.get('promptCrop') or not all(entry.get('optionCrops') or [])
                    or 'expectedOptionIds' not in entry):
                review.append({'paper':paper['id'], 'reason':'Source crop or option order requires review for '+qid})
                continue
            official_answer = str(numeric[qid]) if integer else key[qid]
            answer = numeric[qid] if integer else options.index(official_answer)
            question = dict(id=question_id, officialId=qid, officialAnswer=official_answer, answer=answer,
                            optionIds=options, exams=[paper['exam']], year=paper['year'], shift=paper['shift'],
                            sourceUrl=paper['paperUrl'], keyUrl=paper['keyUrl'], permissionEvidence=paper['permission']['evidence'],
                            subject=entry['subject'], chapter=entry['chapter'], prompt=entry['prompt'], options=entry.get('options', []))
            if integer:
                question['responseType'] = 'integer'
            elif numbered:
                question['numberedOptions'] = True
            if edition := entry.get('hinglishQuestion'):
                prompt_hi, options_hi = edition.get('prompt'), edition.get('options')
                if (not isinstance(prompt_hi, str) or not prompt_hi.strip()
                        or not isinstance(options_hi, list) or len(options_hi) != len(question['options'])
                        or not all(isinstance(option, str) and option.strip() for option in options_hi)):
                    review.append({'paper':paper['id'], 'reason':'Hinglish question or options need review for '+qid})
                else:
                    question.update(promptHi=prompt_hi, optionsHi=options_hi)
            try:
                if entry.get('questionCrop'):
                    if not numbered or any(entry['options']):
                        raise ValueError('Booklet image requires numbered choices without separate option text')
                    question['questionImage'] = crop(doc, entry['questionCrop'], question_id+'-question', assets)
                if entry.get('figureDependent') and not (entry.get('reviewedVector') or entry.get('promptCrop') or entry.get('optionCrops') or entry.get('questionCrop')):
                    raise ValueError('Figure-dependent question is missing its source crop')
                if entry.get('reviewedVector'):
                    vector = entry['reviewedVector']
                    if not re.fullmatch(r'/diagrams/[a-z0-9-]+\.svg', vector) or not (ROOT/'public'/vector.lstrip('/')).is_file():
                        raise ValueError('Reviewed diagram asset is unavailable')
                    question.update(diagram=vector, alt=entry['promptAlt'], diagramOrigin='Vector redrawn from the official PDF')
                elif entry.get('promptCrop'):
                    question.update(diagram=crop(doc, entry['promptCrop'], question_id, assets), alt=entry['promptAlt'])
                    if entry.get('sourcePrompt'):
                        question['sourcePrompt'] = True
                if entry.get('optionCrops'):
                    if len(entry['optionCrops']) != 4:
                        raise ValueError('Incomplete option crops')
                    question['optionAlts'] = entry.get('optionAlts', [])
                    question['optionDiagrams'] = [crop(doc, box, question_id+'-'+str(i), assets) if box else None
                                                  for i, box in enumerate(entry['optionCrops'])]
            except (KeyError, ValueError) as error:
                review.append({'paper':paper['id'], 'reason':f'Figure review for {qid}: {error}'})
                continue
            try:
                read_solution(entry, question, paper, review, stats)
            except (URLError, ValueError, TimeoutError) as error:
                review.append({'paper':paper['id'], 'reason':f'Solution provider retry needed for {qid}: {type(error).__name__}'})
            seen.add(question_id)
            catalog['questions'].append(question)


def main():
    config = json.loads((ROOT/'data/sources.json').read_text())
    catalog = {'questions': [], 'queue': [], 'stats': dict(mapped=0, matched=0, republishable=0, translationReview=0, guided=0), 'discovered': []}
    discovered = {}
    for archive in config['archives']:
        try:
            for result in discover(archive):
                discovered.setdefault(result['url'], result)
        except (URLError, TimeoutError, ValueError) as error:
            print(f'Archive retry exhaustion: {error}', file=sys.stderr)
            catalog['queue'].append({'paper':archive['exam'], 'reason':'Official archive fetch failed; retry scheduled'})
    # Merge the checked direct-PDF inventory. Third-party mirrors remain excluded:
    # a public copy is not evidence that it is an official or reusable source.
    inventory_path = ROOT/'data/papers.json'
    inventory = json.loads(inventory_path.read_text()) if inventory_path.exists() else []
    for item in inventory:
        url = item.get('url')
        if item.get('official') is True and https(url) and urlsplit(url).hostname in OFFICIAL:
            discovered.setdefault(url, {
                'exam':'JEE Main', 'url':url, 'title':item.get('title','Official question paper'),
                'year':item.get('year'), 'kind':'paper'
            })
    configured_urls = {paper['paperUrl'] for paper in config['papers']}
    pending_official = [item for item in discovered.values()
                        if item.get('kind') == 'paper' and item['url'] not in configured_urls]
    catalog['stats']['officialPaperInventory'] = sum(item.get('kind') == 'paper' for item in discovered.values())
    catalog['stats']['configuredPapers'] = len(config['papers'])
    catalog['stats']['pendingOfficialPapers'] = len(pending_official)
    for item in pending_official:
        catalog['queue'].append({
            'paper':item.get('title', item['exam']),
            'reason':'Official paper found; final-key mapping and chapter review required before publication',
            'url':item['url']
        })
    catalog['discovered'] = sorted(discovered.values(), key=lambda item:item['url'])
    with tempfile.TemporaryDirectory(dir=ROOT) as staging:
        assets = Path(staging)
        seen = set()
        for paper in config['papers']:
            if not re.fullmatch(r'[a-z0-9-]+', paper['id']):
                raise ValueError('Unsafe paper ID')
            import_paper(paper, catalog, assets, seen)
        destination = ROOT/'public/paper-assets'
        destination.mkdir(exist_ok=True)
        for image in assets.iterdir():
            image.replace(destination/image.name)
        output = ROOT/'data/catalog.json'
        temporary = output.with_suffix('.tmp')
        temporary.write_text(json.dumps(catalog, ensure_ascii=False, indent=2)+'\n')
        temporary.replace(output)
        referenced = {Path(q['diagram']).name for q in catalog['questions'] if q.get('diagram')}
        referenced.update(Path(q['questionImage']).name for q in catalog['questions'] if q.get('questionImage'))
        referenced.update(Path(path).name for q in catalog['questions'] for path in q.get('optionDiagrams', []) if path)
        for image in destination.glob('*.png'):
            if image.name not in referenced:
                image.unlink()
    print(json.dumps({**catalog['stats'], 'published': len(catalog['questions']), 'discovered': len(discovered)}))


if __name__ == '__main__':
    main()
