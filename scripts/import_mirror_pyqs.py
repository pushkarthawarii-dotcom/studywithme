"""Import permission-confirmed PYQs from structured paper PDFs and question pages.

Only records whose paper answer, chapter metadata, four choices (or numeric answer),
and reusable explanation all agree are published. MathJax-only records are deferred
until their notation can be preserved losslessly.
"""
import concurrent.futures
import hashlib
import io
import json
import re
import tempfile
import time
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

import fitz
from lxml import html
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'data/mirror-pyqs.json'
ASSETS = ROOT/'public/mirror-assets'
PAPERS = [
    ('JEE Main', 2024, '9 Apr · Evening Shift',
     'https://pdf.questions.examgoal.com/download/paper/jee/jee-main/jee-main-2024-online-9th-april-evening-shift/en.pdf'),
    ('NEET', 2024, '5 May · Main Exam',
     'https://pdf.questions.examgoal.com/download/paper/medical/neet/neet-2024/en.pdf'),
]
ALIASES = {
    'Body Fluids and Its Circulation':'Body Fluids and Circulation',
    'Human Health and Diseases':'Human Health and Disease',
    'Basics of Organic Chemistry':'General Organic Chemistry',
    'Compounds Containing Nitrogen':'Amines',
    'd and f Block Elements':'The d- and f-Block Elements',
    'p Block Elements':'The p-Block Elements',
    's Block Elements':'The s-Block Elements',
    'Some Basic Concepts of Chemistry':'Mole Concept',
    'Atomic Structure':'Structure of Atom',
    'p-Block Elements':'The p-Block Elements',
    'Semiconductor':'Semiconductor Electronics',
    "Biotechnology and It's Applications":'Biotechnology and Its Applications',
    'Some Basic Concepts of Organic Chemistry':'General Organic Chemistry',
    'Organic Compounds Containing Nitrogen':'Amines',
    'Periodic Table and Periodicity':'Classification of Elements and Periodicity',
    'Atoms and Nuclei':'Atoms',
    'Units & Measurement':'Units and Measurements',
    'Capacitor':'Electrostatic Potential and Capacitance',
}


def fetch(url, tries=3):
    for attempt in range(tries):
        try:
            with urlopen(Request(url, headers={'User-Agent':'StudyWithMe permission-confirmed PYQ importer/1.0'}), timeout=35) as response:
                return response.read()
        except Exception:
            if attempt + 1 == tries:
                raise
            time.sleep(1 + attempt)


def paper_links(document):
    links = []
    for page in document:
        for link in page.get_links():
            url = link.get('uri','').split('?')[0]
            match = re.fullmatch(r'https://questions\.examside\.com/past-years/(?:jee|medical)/question/([a-z0-9-]+)', url)
            if match and (not links or links[-1][0] != match.group(1)):
                links.append((match.group(1), url))
    unique = []
    seen = set()
    for value in links:
        if value[0] not in seen:
            unique.append(value); seen.add(value[0])
    return unique


def answer_key(document):
    text = '\n'.join(page.get_text(sort=True) for page in document)
    section = text.rpartition('Answer Key')[2]
    return {int(number):answer for number,answer in re.findall(r'\b(\d{1,3})\.\s+([A-D]|-?\d+(?:\.\d+)?(?:\s*(?:-|to)\s*-?\d+(?:\.\d+)?)?)\b', section)}


def clean_text(node):
    return ' '.join(node.text_content().split())


def metadata(tree):
    for script in tree.xpath('//script[@type="application/ld+json"]/text()'):
        try:
            data = json.loads(script)
        except json.JSONDecodeError:
            continue
        items = data.get('itemListElement', []) if isinstance(data, dict) else []
        if len(items) >= 3:
            return items[1].get('name'), ALIASES.get(items[2].get('name'),items[2].get('name'))
    return None, None


def image_url(node):
    images = node.xpath('.//img')
    if len(images) > 1:
        return None, 'multiple images'
    if not images:
        return None, None
    value = images[0].get('data-orsrc') or images[0].get('src')
    return value, None


def parse_page(qid, url):
    tree = html.fromstring(fetch(url))
    cards = tree.xpath(f'//*[@data-question and @data-qid="{qid}"]')
    if len(cards) != 1:
        return {'deferred':'question card missing or ambiguous','qid':qid,'url':url}
    card = cards[0]
    subject, chapter = metadata(tree)
    body = card.xpath('.//*[contains(concat(" ",normalize-space(@class)," ")," q-body ")]')
    result = card.xpath('.//*[contains(concat(" ",normalize-space(@class)," ")," q-result ")]//*[contains(concat(" ",normalize-space(@class)," ")," q-prose ")]')
    options = card.xpath('.//*[contains(concat(" ",normalize-space(@class)," ")," option-content ")]')
    if not subject or not chapter or len(body) != 1 or not result:
        return {'deferred':'metadata, prompt or explanation missing','qid':qid,'url':url}
    if body[0].xpath('.//mjx-container') or any(node.xpath('.//mjx-container') for node in options):
        return {'deferred':'MathJax notation needs lossless conversion','qid':qid,'url':url}
    prompt_image, image_error = image_url(body[0])
    option_images = []
    for node in options:
        value, error = image_url(node)
        if error:
            return {'deferred':'option has '+error,'qid':qid,'url':url}
        option_images.append(value)
    solution_image, solution_error = image_url(result[0])
    if image_error or solution_error:
        return {'deferred':'prompt or solution has multiple images','qid':qid,'url':url}
    solution_math = bool(result[0].xpath('.//mjx-container'))
    paragraphs = [] if solution_math else [clean_text(node) for node in result[0].xpath('.//p') if clean_text(node)]
    if not paragraphs and not solution_math:
        explanation = clean_text(result[0])
        paragraphs = [explanation] if explanation else []
    if not paragraphs and not solution_math:
        return {'deferred':'empty explanation','qid':qid,'url':url}
    prompt = clean_text(body[0])
    choices = [clean_text(node) for node in options]
    return dict(qid=qid,url=url,subject=subject,chapter=chapter,prompt=prompt,
                options=choices,promptImage=prompt_image,optionImages=option_images,
                solutionImage=solution_image,steps=paragraphs,solutionPending=solution_math)


def store_image(url, name):
    if not url:
        return None
    content = fetch(url)
    digest = hashlib.sha256(content).hexdigest()[:16]
    suffix = Path(urlsplit(url).path).suffix.lower()
    if suffix == '.svg':
        target = ASSETS/f'{name}-{digest}.svg'
        if not target.exists(): target.write_bytes(content)
        return '/mirror-assets/'+target.name
    target = ASSETS/f'{name}-{digest}.webp'
    if not target.exists():
        with Image.open(io.BytesIO(content)) as source:
            source.thumbnail((1400,1400), Image.Resampling.LANCZOS)
            if source.mode not in ('RGB','RGBA'):
                source=source.convert('RGBA')
            if source.mode == 'RGBA':
                canvas=Image.new('RGB',source.size,'white'); canvas.paste(source,mask=source.getchannel('A')); source=canvas
            source.save(target,'WEBP',quality=90,method=6)
    return '/mirror-assets/'+target.name


def main():
    permission = json.loads((ROOT/'data/reuse-permissions.json').read_text())['questions.examgoal.com']
    ASSETS.mkdir(exist_ok=True)
    output, deferred, prompt_hashes = [], [], set()
    for exam,year,shift,paper_url in PAPERS:
        raw = fetch(paper_url)
        with fitz.open(stream=raw,filetype='pdf') as document:
            links, answers = paper_links(document), answer_key(document)
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
            records = list(executor.map(lambda item: parse_page(*item), links))
        for number, record in enumerate(records, 1):
            if record.get('deferred') or number not in answers:
                deferred.append({'paper':f'{exam} {year} {shift}','number':number,**record})
                continue
            numeric = not re.fullmatch(r'[A-D]', answers[number])
            if numeric:
                if record['options']:
                    deferred.append({'paper':f'{exam} {year} {shift}','number':number,'reason':'numeric question unexpectedly has options'})
                    continue
                try: answer = int(float(answers[number]))
                except ValueError:
                    deferred.append({'paper':f'{exam} {year} {shift}','number':number,'reason':'numeric range needs review'})
                    continue
            else:
                if len(record['options']) != 4:
                    deferred.append({'paper':f'{exam} {year} {shift}','number':number,'reason':'four choices not found'})
                    continue
                answer = ord(answers[number])-65
            signature = hashlib.sha256((' '.join([record['prompt'],*record['options']])).lower().encode()).hexdigest()
            if signature in prompt_hashes:
                deferred.append({'paper':f'{exam} {year} {shift}','number':number,'reason':'duplicate question hash'})
                continue
            prompt_hashes.add(signature)
            asset_prefix=f'{exam.lower().replace(" ","-")}-{year}-{record["qid"]}'
            diagram=store_image(record['promptImage'],asset_prefix+'-q')
            option_diagrams=[store_image(value,asset_prefix+f'-o{i+1}') for i,value in enumerate(record['optionImages'])]
            solution_diagram=store_image(record['solutionImage'],asset_prefix+'-s')
            question=dict(id=f'mirror-{exam.lower().replace(" ","-")}-{year}-{record["qid"]}',
                officialId=record['qid'],answer=answer,exams=[exam],year=year,shift=shift,
                subject=record['subject'],chapter=record['chapter'],prompt=record['prompt'] or 'Use the source diagram below.',
                options=[] if numeric else record['options'],sourceUrl=paper_url,solutionSourceUrl=record['url'],
                permissionEvidence=permission['evidence'],answerAuthority='Published paper key',
                sourceKind='permission-confirmed mirror')
            if record['steps']: question['steps']={'en':record['steps']}
            else: question['solutionPending']=True
            if numeric: question['responseType']='integer'
            if diagram: question.update(diagram=diagram,alt=f'{exam} {year} question {number} diagram')
            if any(option_diagrams):
                question['optionDiagrams']=option_diagrams
                question['optionAlts']=[f'Option {chr(65+i)} diagram' for i in range(4)]
            if solution_diagram: question.update(solutionDiagram=solution_diagram,solutionAlt=f'Solution diagram for question {number}')
            output.append(question)
    referenced={Path(path).name for q in output for path in [q.get('diagram'),q.get('solutionDiagram'),*(q.get('optionDiagrams') or [])] if path}
    for asset in ASSETS.iterdir():
        if asset.name not in referenced: asset.unlink()
    OUT.write_text(json.dumps({'questions':output,'deferred':deferred,'permission':permission},ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'published':len(output),'deferred':len(deferred),'assets':len(referenced)}))


if __name__ == '__main__':
    main()
