"""Recover answer-keyed questions directly from permission-confirmed paper PDFs."""
import argparse
import base64
import concurrent.futures
import gzip
import hashlib
import io
import json
import re
from collections import Counter
from urllib.error import URLError

import fitz
from PIL import Image, ImageChops, ImageDraw

from import_mirror_pyqs import CACHE, PDF_LOCK, ROOT, fetch, inventory, paper_links


def read_key(document):
    text = '\n'.join(page.get_text(sort=True) for page in document)
    section = text.partition('Answer Key')[2]
    entries = {}
    conflicts = set()
    pattern = r'\b(\d{1,3})\.\s+([A-D]|[−-]?\d{1,6}(?:\.0+)?)(?![\w.])(?=\s*(?:\d{1,3}\.\s|\n|$))'
    for number, answer in re.findall(pattern, section):
        number = int(number)
        if number in entries and entries[number] != answer:
            conflicts.add(number)
        entries[number] = answer.replace('−', '-')
    return {number: answer for number, answer in entries.items() if number not in conflicts}


def question_layout(document):
    subject = None
    for index, page in enumerate(document):
        if index == 0:
            continue
        events = []
        footers = []
        for x, y, _, bottom, text, *_ in page.get_text('blocks'):
            if heading := re.fullmatch(r'(Physics|Chemistry|Mathematics|Biology|Botany|Zoology)\s*\n\s*\d+ questions\s*', text):
                events.append((y, 'subject', heading[1]))
            elif header := re.match(r'Q(\d+)\.\s*\n([^\n]+)', text):
                events.append((y, 'question', (int(header[1]), header[2], bottom)))
            elif text.startswith('Keep practising on the ExamGOAL app') and y > page.rect.height * .8:
                footers.append(y)
        events.sort()
        for position, (top, kind, value) in enumerate(events):
            if kind == 'subject':
                subject = 'Biology' if value in {'Botany','Zoology'} else value
                continue
            number, response, header_bottom = value
            bottom = events[position + 1][0] - 5 if position + 1 < len(events) else None
            if bottom is None and footers:
                bottom = min(footers) - 10
            if subject and bottom and bottom > header_bottom + 12:
                yield page, number, subject, response, fitz.Rect(32, header_bottom + 1, page.rect.width - 31, bottom)


def artwork(page, region, qid):
    links = [link['from'] for link in page.get_links()
             if '/question/' + qid + '?' in link.get('uri','')
             and link['from'].x0 > region.x1 - 70 and link['from'].intersects(region)]
    scale = 2.25
    pixmap = page.get_pixmap(matrix=fitz.Matrix(scale, scale), clip=region, alpha=False)
    image = Image.frombytes('RGB', (pixmap.width, pixmap.height), pixmap.samples)
    background = image.getpixel((1, 1))
    draw = ImageDraw.Draw(image)
    for rect in links:
        draw.rectangle((int(rect.x0*scale)-pixmap.x-1, int(rect.y0*scale)-pixmap.y-1,
                        int(rect.x1*scale)-pixmap.x+1, int(rect.y1*scale)-pixmap.y+1), fill=background)
    contrast = ImageChops.difference(image, Image.new('RGB',image.size,background)).convert('L')
    bounds = contrast.point(lambda value: 255 if value > 40 else 0).getbbox()
    if not bounds:
        return None
    x0, y0, x1, y1 = bounds
    image = image.crop((max(0,x0-6),max(0,y0-6),min(image.width,x1+6),min(image.height,y1+6)))
    output = io.BytesIO()
    image.save(output, format='WEBP', quality=88)
    return base64.b64encode(output.getvalue()).decode('ascii')


def recover(paper, present, permission):
    exam, year, shift, url = paper
    failures = Counter()
    for variant in (url,url.removesuffix('/en.pdf')+'/en-dark.pdf'):
        try:
            raw = fetch(variant)
            if not raw.startswith(b'%PDF-') or b'%%EOF' not in raw[-1024:]:
                raise ValueError('Incomplete paper PDF')
            with PDF_LOCK, fitz.open(stream=raw,filetype='pdf') as document:
                links, total = paper_links(document)
                key = read_key(document)
                questions = []
                for page, number, subject, response, region in question_layout(document):
                    if number not in links:
                        failures['missing question link'] += 1
                        continue
                    qid, question_url = links[number]
                    question_id = f'mirror-{exam.lower().replace(" ","-")}-{year}-{qid}'
                    if question_id in present:
                        continue
                    answer = key.get(number)
                    integer = bool(re.fullmatch(r'-?\d{1,6}(?:\.0+)?',answer or ''))
                    text = page.get_text(clip=region)
                    if integer and 'Numerical' in response:
                        correct, options = int(float(answer)), []
                    elif answer in {'A','B','C','D'} and 'Single Correct Answer' in response and set(re.findall(r'\(([A-D])\)', text)) == set('ABCD'):
                        correct, options = ord(answer)-65, ['','','','']
                    else:
                        failures['response or key needs review'] += 1
                        continue
                    image = artwork(page,region,qid)
                    if not image:
                        failures['empty question crop'] += 1
                        continue
                    question = dict(id=question_id,officialId=qid,exams=[exam],year=year,shift=shift,
                        sourceUrl=url,solutionSourceUrl=question_url,subject=subject,
                        chapter='Chapter pending',prompt=f'Paper question {number}',paperNumber=number,
                        answer=correct,options=options,answerAuthority='Published paper key',
                        sourceKind='permission-confirmed mirror',permissionEvidence=permission['evidence'],
                        pdfFallback=True,solutionPending=True,
                        promptMarkup=f'<img class="paper-question" src="data:image/webp;base64,{image}" alt="Question {number} and its choices as printed in the paper">')
                    question['contentFingerprint'] = hashlib.sha256(image.encode()).hexdigest()
                    if integer:
                        question['responseType'] = 'integer'
                    questions.append(question)
                return questions, failures, total
        except (URLError, OSError, ValueError, RuntimeError) as error:
            failures[type(error).__name__] += 1
    return [], failures, 0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--year', type=int)
    parser.add_argument('--limit', type=int)
    args = parser.parse_args()
    CACHE.mkdir(exist_ok=True)
    permission = json.loads((ROOT/'data/reuse-permissions.json').read_text())['questions.examgoal.com']
    archive = ROOT/'data/mirror-years'
    present = {q['id'] for file in archive.glob('*.json.gz')
               for q in json.loads(gzip.decompress(file.read_bytes()))['questions']}
    present.update(q['id'] for q in json.loads((ROOT/'data/mirror-pyqs.json').read_text())['questions'])
    papers = [paper for paper in inventory() if args.year is None or paper[1] == args.year]
    if args.limit:
        papers = papers[:args.limit]
    output = ROOT/'data/mirror-pdf'
    output.mkdir(exist_ok=True)
    years = {}
    counts = Counter()
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for paper, (questions, failures, total) in zip(papers,pool.map(lambda p:recover(p,present,permission),papers)):
            print(f'{paper[2]}: {len(questions)} recovered / {total} paper questions {dict(failures)}',flush=True)
            years.setdefault(paper[1],[]).extend(questions)
            counts.update(failures)
    for year, questions in years.items():
        destination = output/f'{year}.json.gz'
        destination.write_bytes(gzip.compress(json.dumps({'questions':questions,'deferred':[]},separators=(',',':')).encode(),mtime=0))
    print(json.dumps({'recovered':sum(map(len,years.values())),'review':dict(counts)}))


if __name__ == '__main__':
    main()
