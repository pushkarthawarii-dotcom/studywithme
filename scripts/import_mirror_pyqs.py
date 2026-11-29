"""Import permission-confirmed PYQs from structured paper PDFs and question pages.

Only records whose paper answer, chapter metadata, four choices (or numeric answer),
and reusable explanation all agree are published. MathJax-only records are deferred
until their notation can be preserved losslessly.
"""
import concurrent.futures
import argparse
import gzip
import hashlib
from html import escape
import io
import json
import re
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from urllib.error import HTTPError

import fitz
from lxml import html
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'data/mirror-pyqs.json'
ASSETS = ROOT/'public/mirror-assets'
CACHE = Path('/tmp/studywithme-pyq-cache')
GLYPHS = {}
PDF_LOCK = threading.Lock()
HOSTS = {'pdf.questions.examgoal.com', 'pdf-cdn.examgoal.net', 'questions.examside.com', 'app-content.cdn.examgoal.net'}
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
    def allowed(value):
        parsed = urlsplit(value)
        return parsed.scheme == 'https' and parsed.netloc in HOSTS
    if not allowed(url):
        raise ValueError('Unapproved archive host')
    cached = CACHE/hashlib.sha256(url.encode()).hexdigest()
    if cached.exists():
        return gzip.decompress(cached.read_bytes())
    for attempt in range(tries):
        try:
            with urlopen(Request(url, headers={'User-Agent':'StudyWithMe permission-confirmed PYQ importer/1.0'}), timeout=35) as response:
                if not allowed(response.geturl()):
                    raise ValueError('Unapproved archive redirect')
                data = response.read(32_000_001)
                if len(data) > 32_000_000:
                    raise ValueError('Archive response too large')
                temporary = cached.with_suffix(f'.{time.time_ns()}')
                temporary.write_bytes(gzip.compress(data, compresslevel=1))
                temporary.replace(cached)
                return data
        except (OSError, TimeoutError) as error:
            if isinstance(error, HTTPError) and error.code in (403, 404, 410):
                raise
            if attempt + 1 == tries:
                raise
            time.sleep(1 + attempt)


def paper_links(document):
    links = {}
    headers = []
    for page in document:
        positions = [(block[1], int(match[1])) for block in page.get_text('blocks')
                     if (match := re.match(r'Q(\d+)\.\s*\n', block[4]))]
        headers.extend(number for _, number in positions)
        for link in page.get_links():
            url = link.get('uri','').split('?')[0]
            match = re.fullmatch(r'https://questions\.examside\.com/past-years/(?:jee|medical)/question/([A-Za-z0-9-]+)', url)
            if match:
                for top, number in positions:
                    if abs(top - link['from'].y0) < 9:
                        links.setdefault(number, set()).add((match[1], url))
    if not headers or sorted(headers) != list(range(1, len(headers)+1)):
        raise ValueError('Paper numbering missing or ambiguous')
    return {number: next(iter(values)) for number, values in links.items() if len(values) == 1}, len(headers)


def answer_key(document):
    text = '\n'.join(page.get_text(sort=True) for page in document)
    section = text.rpartition('Answer Key')[2]
    return {int(number):answer for number,answer in re.findall(r'\b(\d{1,3})\.\s+([A-D]|-?\d+(?:\.\d+)?(?:\s*(?:-|to)\s*-?\d+(?:\.\d+)?)?)\b', section)}


def clean_text(node):
    return ' '.join(node.text_content().split())


def rich_text(node, glyphs):
    """Rebuild source prose with safe formatting, diagrams and MathJax geometry."""
    def render(element, in_svg=False):
        tag = element.tag
        if not isinstance(tag, str) or tag in {'script','style','iframe','object'}:
            return ''
        if tag == 'img':
            url = element.get('src', '')
            parsed = urlsplit(url)
            image_hosts = {'app-content.cdn.examgoal.net','neetcare-image.cdn.examgoal.net','imagex.cdn.examgoal.net'}
            if parsed.scheme != 'https' or parsed.netloc not in image_hosts or not parsed.path:
                raise ValueError('Unapproved image source')
            return f'<img loading="lazy" src="{escape(url)}" alt="{escape(element.get("alt", "Question diagram"))}">'
        if tag == 'mjx-container':
            return ''.join(render(child, True) for child in element)
        if in_svg:
            if tag in {'title','desc','defs'}:
                return ''
            if tag not in {'svg','g','use','path','rect','line','circle','polygon','polyline','ellipse','text'}:
                raise ValueError('Unsupported equation geometry: '+tag)
            attributes = {name: value for name, value in element.attrib.items()
                          if name in {'viewbox','width','height','x','y','x1','x2','y1','y2','points',
                                      'd','transform','fill','stroke','stroke-width','cx','cy','r','rx','ry','font-size'}
                          and re.fullmatch(r'[A-Za-z0-9. ,()+%#-]+', value)}
            if tag == 'use':
                reference = element.get('href') or element.get('xlink:href') or ''
                if reference not in glyphs:
                    raise ValueError('Missing equation glyph')
                path = glyphs[reference]
                if not path:
                    return ''
                glyph_id = 'g'+hashlib.sha256(path.encode()).hexdigest()[:20]
                GLYPHS[glyph_id] = path
                attributes['href'] = '/mirror-math.svg#'+glyph_id
            if tag == 'svg':
                attributes['class'] = 'pyq-equation'
            rendered = ''.join(f' {"viewBox" if name=="viewbox" else name}="{escape(value)}"' for name,value in attributes.items())
            return f'<{tag}{rendered}>'+escape(element.text or '')+''.join(render(child,True) for child in element)+f'</{tag}>'
        content = escape(element.text or '') + ''.join(render(child)+escape(child.tail or '') for child in element)
        if tag == 'br':
            return '<br>'
        if tag in {'p','div','strong','em','b','i','u','sub','sup','table','thead','tbody','tr','td','th','ul','ol','li','blockquote'}:
            return f'<{tag}>{content}</{tag}>'
        return content
    return render(node)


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
    try:
        raw = fetch(url, tries=1)
    except HTTPError as error:
        if error.code not in {500, 502, 503, 504}:
            raise
        raw = fetch(url+'?utm_source=pdf&utm_medium=link', tries=2)
    tree = html.fromstring(raw)
    cards = tree.xpath(f'//*[@data-question and @data-qid="{qid}"]')
    if len(cards) != 1:
        return {'deferred':'question card missing or ambiguous','qid':qid,'url':url}
    card = cards[0]
    subject, chapter = metadata(tree)
    body = card.xpath('.//*[contains(concat(" ",normalize-space(@class)," ")," q-body ")]')
    result = card.xpath('.//*[contains(concat(" ",normalize-space(@class)," ")," q-result ")]//*[contains(concat(" ",normalize-space(@class)," ")," q-prose ")]')
    options = card.xpath('.//*[contains(concat(" ",normalize-space(@class)," ")," option-content ")]')
    if not subject or not chapter or len(body) != 1:
        return {'deferred':'metadata or prompt missing','qid':qid,'url':url}
    glyphs = {'#'+path.get('id'): path.get('d') for path in tree.xpath('//path[@id and @d]')
              if re.fullmatch(r'MJX-[A-Za-z0-9-]+', path.get('id')) and re.fullmatch(r'[A-Za-z0-9. ,+-]*', path.get('d'))}
    try:
        prompt_markup = rich_text(body[0], glyphs)
        option_markup = [rich_text(node, glyphs) for node in options]
    except ValueError as error:
        return {'deferred':str(error),'qid':qid,'url':url}
    solution_markup = ''
    if result:
        try:
            solution_markup = rich_text(result[0], glyphs)
        except ValueError:
            pass
    return dict(qid=qid,url=url,subject=subject,chapter=chapter,prompt=clean_text(body[0]),kind=card.get('data-type'),
                options=[clean_text(node) for node in options],promptMarkup=prompt_markup,
                optionMarkup=option_markup,solutionMarkup=solution_markup,
                paperTitle=' '.join(card.xpath('.//*[contains(@class,"q-paper")]/text()')))


def legacy_content(body, options, result):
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
    return dict(prompt=prompt,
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


def inventory():
    listed = {}
    aliases = {paper[3]:paper[2] for paper in PAPERS}
    for exam, category, filename in [('JEE Main','jee/jee-main','papers'), ('NEET','medical/neet','neet-papers')]:
        index = f'https://pdf.questions.examgoal.com/past-years/year-wise/{category}'
        paths = html.fromstring(fetch(index)).xpath('//a/@href')
        urls = {'https://pdf.questions.examgoal.com'+path for path in paths
                if re.fullmatch(r'/download/paper/'+category+r'/[a-z0-9-]+/en\.pdf', path)}
        rows = json.loads((ROOT/f'data/{filename}.json').read_text())
        urls.update(row['url'] for row in rows if row['url'].startswith('https://pdf.questions.examgoal.com/'))
        titles = {row['url']:row['title'] for row in rows}
        official = json.loads((ROOT/'data/sources.json').read_text())['papers']
        for url in sorted(urls):
            slug = url.split('/')[-2]
            year = re.search(r'(?:^|-)(20(?:1[0-9]|2[0-6]))(?:-|$)', slug)
            if not year:
                continue
            year = int(year[1])
            title = titles.get(url,slug.replace('-', ' ').title())
            # Already-published sittings use the authority's source and stable IDs.
            matching = re.search(r'-(\d+)(?:st|nd|rd|th)-(april|january)-(morning|evening)',slug)
            if matching and exam == 'JEE Main':
                day, month, shift = matching.groups()
                prefix = f'jee-{year}-{4 if month=="april" else 1:02d}-{int(day):02d}-{1 if shift=="morning" else 2}-'
                if any(p['id'].startswith(prefix) for p in official):
                    continue
            if exam == 'NEET' and slug in {'neet-2020','neet-2020-phase-1'}:
                continue
            listed[url] = (exam,year,aliases.get(url,title),url)
    return sorted(listed.values(),key=lambda row:(row[1],row[0],row[2]))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--limit', type=int)
    parser.add_argument('--through', type=int)
    parser.add_argument('--year', type=int)
    parser.add_argument('--output-dir', type=Path)
    args = parser.parse_args()
    permission = json.loads((ROOT/'data/reuse-permissions.json').read_text())['questions.examgoal.com']
    CACHE.mkdir(exist_ok=True)
    output, deferred, prompt_hashes = [], [], set()
    coverage = []
    prior_path = args.output_dir/f'{args.year}.json.gz' if args.output_dir else OUT
    prior = {}
    if prior_path.exists():
        prior = (json.loads(gzip.decompress(prior_path.read_bytes())) if args.output_dir
                 else json.loads(prior_path.read_text()))
    prior_by_paper = {}
    for question in prior.get('questions',[]):
        prior_by_paper.setdefault(question['sourceUrl'],[]).append(question)

    def checkpoint():
        generated = {q['id'] for q in output}
        questions = output + [q for rows in prior_by_paper.values() for q in rows if q['id'] not in generated]
        if args.output_dir:
            args.output_dir.mkdir(parents=True,exist_ok=True)
        glyph_file = (args.output_dir/f'{args.year}.svg' if args.output_dir else ROOT/'public/mirror-math.svg')
        if glyph_file.exists():
            for key,path in re.findall(r'<path id="(g[a-f0-9]+)" d="([^"]+)"',glyph_file.read_text()):
                GLYPHS.setdefault(key,path)
        glyph_temp = glyph_file.with_suffix('.tmp')
        glyph_temp.write_text('<svg xmlns="http://www.w3.org/2000/svg"><defs>'+
            ''.join(f'<path id="{key}" d="{path}"/>' for key,path in sorted(GLYPHS.items()))+'</defs></svg>')
        glyph_temp.replace(glyph_file)
        destination = args.output_dir/f'{args.year}.json.gz' if args.output_dir else OUT
        temporary = destination.with_suffix('.tmp')
        payload = json.dumps({'questions':questions,'deferred':deferred,'coverage':coverage,'permission':permission},ensure_ascii=False,separators=(',',':'))+'\n'
        if args.output_dir:
            temporary.write_bytes(gzip.compress(payload.encode(),mtime=0))
        else:
            temporary.write_text(payload)
        temporary.replace(destination)
        return len(questions)

    def parse_link(link):
        try:
            return parse_page(*link)
        except HTTPError as error:
            return {'deferred':f'HTTP {error.code}','qid':link[0],'url':link[1]}
        except (OSError, ValueError, TimeoutError) as error:
            return {'deferred':type(error).__name__,'qid':link[0],'url':link[1]}

    def read_paper(paper):
        exam,year,shift,url = paper
        try:
            raw = fetch(url)
            with PDF_LOCK, fitz.open(stream=raw,filetype='pdf') as document:
                links, total = paper_links(document)
                answers = answer_key(document)
            return links,total,answers,None
        except (OSError, ValueError, RuntimeError) as error:
            return {},0,{},str(error)

    all_papers = inventory()
    if args.year:
        all_papers = [paper for paper in all_papers if paper[1] == args.year]
    if args.through:
        all_papers = [paper for paper in all_papers if paper[1] <= args.through]
    if args.limit:
        all_papers = list(dict.fromkeys([*PAPERS,*all_papers[:args.limit]]))
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pdf_pool, concurrent.futures.ThreadPoolExecutor(max_workers=36) as page_pool:
      for paper, result in zip(all_papers,pdf_pool.map(read_paper,all_papers)):
        exam,year,shift,paper_url = paper
        links,total,answers,error = result
        existing = {}
        if args.output_dir:
            for q in prior_by_paper.get(paper_url,[]):
                number = q.get('paperNumber')
                if number not in links or q['officialId'] != links[number][0]:
                    continue
                numeric = q.get('responseType') == 'integer'
                label = str(q['answer']) if numeric else chr(ord('A')+q['answer'])
                recorded = answers.get(number,'')
                if recorded == label or (numeric and re.fullmatch(re.escape(label)+r'\.0+',recorded)):
                    existing[number] = q
        output.extend(existing.values())
        for q in existing.values():
            prompt_hashes.add(q['officialId'])
            if q.get('contentFingerprint'):
                prompt_hashes.add(q['contentFingerprint'])
        numbers = sorted((links.keys() & answers.keys()) - existing.keys())
        accepted = len(existing)
        for number, record in zip(numbers,page_pool.map(parse_link,(links[n] for n in numbers))):
            if record.get('deferred'):
                deferred.append({'paper':shift,'number':number,'reason':record['deferred']})
                continue
            numeric = not re.fullmatch(r'[A-D]', answers[number])
            if record['kind'] != ('integer' if numeric else 'mcq'):
                deferred.append({'paper':shift,'number':number,'reason':'Question type and answer key disagree'})
                continue
            if numeric:
                if record['options'] or not re.fullmatch(r'-?\d+(?:\.0+)?',answers[number]):
                    deferred.append({'paper':shift,'number':number,'reason':'Unsupported numeric answer'})
                    continue
                answer = int(answers[number].split('.')[0])
            else:
                if len(record['options']) != 4 or len(set(record['optionMarkup'])) != 4:
                    deferred.append({'paper':f'{exam} {year} {shift}','number':number,'reason':'four choices not found'})
                    continue
                answer = ord(answers[number])-65
            signature = hashlib.sha256(json.dumps([record['promptMarkup'],sorted(record['optionMarkup'])],ensure_ascii=False).encode()).hexdigest()
            if signature in prompt_hashes or record['qid'] in prompt_hashes:
                deferred.append({'paper':f'{exam} {year} {shift}','number':number,'reason':'duplicate question hash'})
                continue
            prompt_hashes.add(signature)
            prompt_hashes.add(record['qid'])
            question=dict(id=f'mirror-{exam.lower().replace(" ","-")}-{year}-{record["qid"]}',
                officialId=record['qid'],answer=answer,exams=[exam],year=year,shift=shift,
                subject=record['subject'],chapter=record['chapter'],prompt=record['prompt'] or 'Use the source diagram below.',
                options=[] if numeric else record['options'],sourceUrl=paper_url,solutionSourceUrl=record['url'],
                permissionEvidence=permission['evidence'],answerAuthority='Published paper key',
                sourceKind='permission-confirmed mirror', paperNumber=number,
                contentFingerprint=signature,
                promptMarkup=record['promptMarkup'],optionMarkup=record['optionMarkup'])
            if record['solutionMarkup']: question['solutionMarkup']=record['solutionMarkup']
            else: question['solutionPending']=True
            if numeric: question['responseType']='integer'
            output.append(question)
            accepted += 1
        coverage.append(dict(exam=exam,year=year,shift=shift,url=paper_url,expected=total,published=accepted,error=error))
        print(f'{year} {shift}: {accepted}/{total}'+(f' ({error})' if error else ''),flush=True)
        if len(coverage) % 3 == 0:
            checkpoint()
    print(json.dumps({'published':checkpoint(),'deferred':len(deferred),'papers':len(coverage)}))


if __name__ == '__main__':
    main()
