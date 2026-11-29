"""Import the matching Hindi edition and convert its prose to Roman Hinglish."""
import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import gzip
import json
from pathlib import Path
import re
from urllib.error import HTTPError, URLError
import unicodedata

from lxml import etree, html

from import_mirror_pyqs import CACHE, GLYPHS, ROOT, fetch, metadata, rich_text


VOWELS = dict(zip('अआइईउऊऋऌऍऎएऐऑऒओऔ',('a','aa','i','ee','u','oo','ri','li','e','e','e','ai','o','o','o','au')))
MARKS = dict(zip('ािीुूृॄॅॆेैॉॊोौॢ',('aa','i','ee','u','oo','ri','ree','e','e','e','ai','o','o','o','au','li')))
CONSONANTS = dict(zip('कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळऱऩ',
    ('k','kh','g','gh','ng','ch','chh','j','jh','ny','t','th','d','dh','n','t','th','d','dh','n','p','ph','b','bh','m','y','r','l','v','sh','sh','s','h','l','r','n')))
NUKTA = {'क':'q','ख':'kh','ग':'gh','ज':'z','ड':'r','ढ':'rh','फ':'f','य':'y'}
WORDS = {
    'है':'hai','हैं':'hain','में':'mein','नहीं':'nahi','से':'se','को':'ko','का':'ka','के':'ke','की':'ki',
    'और':'aur','या':'ya','अतः':'isliye','इसलिए':'isliye','यदि':'agar','तब':'tab','मान':'value','माना':'maana',
    'अभिक्रिया':'reaction','प्रतिक्रिया':'reaction','समीकरण':'equation','विकल्प':'option','उत्तर':'answer',
    'चरण':'step','द्रव्यमान':'mass','मात्रा':'amount','आयतन':'volume','तापमान':'temperature',
    'क्षेत्रफल':'area','दूरी':'doori','बल':'force','ऊर्जा':'energy','धारा':'current','विद्युत':'electric',
    'कोण':'angle','वेग':'velocity','त्वरण':'acceleration','अनुपात':'ratio','प्रतिशत':'percentage',
    'कार्बन':'carbon','हाइड्रोजन':'hydrogen','ऑक्सीजन':'oxygen','हाइड्रोकार्बन':'hydrocarbon',
    'परमाणु':'atom','अणु':'molecule','मोलर':'molar','ग्राम':'gram','संख्या':'number','सही':'sahi',
    'गलत':'galat','दिया':'diya','गया':'gaya','निकाय':'system','इसमें':'ismein',
    'उसमें':'usmein','इसका':'iska','उसका':'uska','एवं':'aur','गैस':'gas','अवस्था':'state',
    'ऑक्सीकरण':'oxidation','सूत्र':'formula','परीक्षण':'test','सान्द्र':'concentrated',
    'सांद्र':'concentrated','दो':'do','करने':'karne','जलाने':'jalane','होती':'hoti'
}


def roman_word(value):
    if value in WORDS:
        return WORDS[value]
    word = unicodedata.normalize('NFD',value)
    result = []
    index = 0
    while index < len(word):
        char = word[index]
        index += 1
        if char in CONSONANTS:
            consonant = CONSONANTS[char]
            if word[index:index+1] == '़':
                consonant = NUKTA.get(char,consonant)
                index += 1
            result.append(consonant)
            next_char = word[index:index+1]
            if next_char == '्':
                index += 1
            elif next_char not in MARKS and (next_char or len(result)==1):
                result.append('a')
        elif char in VOWELS or char in MARKS:
            result.append((VOWELS|MARKS)[char])
        elif char in 'ंँ':
            consonant = word[index:index+1]
            result.append('m' if consonant and consonant in 'पफबभम' else 'n')
        elif char == 'ः':
            result.append('h')
        elif '०' <= char <= '९':
            result.append(str(ord(char)-ord('०')))
        elif char in '।॥':
            result.append('.')
        elif char != '़':
            raise ValueError('Unsupported Hindi glyph')
    return ''.join(result)


def roman_prose(text):
    return re.sub(r'[\u0900-\u097f]+',lambda found:roman_word(found[0]),text)


def field(node,name):
    return node.xpath('.//*[contains(concat(" ",normalize-space(@class)," ")," '+name+' ")]')


def isolated_number(text):
    value=text.strip().replace('−','-')
    return float(value) if re.fullmatch(r'[+-]?(?:\d+(?:\.\d+)?|\.\d+)',value) else None


def parse_translation(card, q, glyphs):
    integer=q.get('responseType')=='integer'
    if card.get('data-type')!=('integer' if integer else 'mcq'):
        return None,'question type mismatch'
    body=field(card,'q-body')
    options=field(card,'option-content')
    results=field(card,'q-result')
    result=field(results[0],'q-prose') if len(results)==1 else []
    option_ids=[option.xpath('ancestor::*[@data-option][1]/@data-option') for option in options]
    if option_ids!=([] if integer else [[str(index)] for index in range(4)]):
        return None,'option labels missing or out of order'
    for english,option in zip(q['options'],options):
        if option.xpath('.//img|.//svg'):
            continue
        english_value=isolated_number(english)
        hindi_value=isolated_number(option.text_content())
        if english_value is not None and hindi_value is not None and english_value!=hindi_value:
            return None,'localized numeric option mismatch'
    data={'fingerprint':q.get('contentFingerprint'),'answer':q['answer'],'source':q['solutionSourceUrl']}
    if len(body)==1 and len(options)==(0 if integer else 4) and re.search(r'[\u0900-\u097f]',body[0].text_content()):
        try:
            data['prompt']=rich_text(body[0],glyphs,roman_prose)
            data['options']=[rich_text(option,glyphs,roman_prose) for option in options]
            if len(set(data['options']))!=len(options):
                data.pop('prompt',None);data.pop('options',None)
        except ValueError:
            data.pop('prompt',None);data.pop('options',None)
    if len(result)==1 and re.search(r'[\u0900-\u097f]',result[0].text_content()):
        try:
            data['solution']=rich_text(result[0],glyphs,roman_prose)
        except ValueError:
            pass
    return (data,None) if data.get('prompt') or data.get('solution') else (None,'No usable Hindi text')


def load_translations(q, questions_by_id):
    url=q['solutionSourceUrl']
    qid=q['officialId']
    if url not in questions_by_id:
        return {},'no linked Hindi edition'
    for suffix in ('?utm_source=pdf&utm_medium=link&lang=hi','?lang=hi','?lang=hi&utm_source=pdf'):
        try:
            tree=html.fromstring(fetch(url+suffix,tries=1,timeout=15))
            cards=tree.xpath('//*[@data-question and @data-qid]')
            card_counts=Counter(card.get('data-qid') for card in cards)
            if card_counts[qid]==1:
                break
            failure='question card missing or ambiguous'
        except (HTTPError, URLError, TimeoutError, ValueError, etree.ParserError) as error:
            failure=f'HTTP {error.code}' if isinstance(error,HTTPError) else type(error).__name__
            if isinstance(error,HTTPError) and error.code not in {500,502,503,504}:
                return {},failure
    else:
        return {},failure
    glyphs={'#'+path.get('id'):path.get('d') for path in tree.xpath('//path[@id and @d]')
            if re.fullmatch(r'MJX-[A-Za-z0-9-]+',path.get('id')) and re.fullmatch(r'[A-Za-z0-9. ,+-]*',path.get('d'))}
    translations={}
    failure=None
    for card in cards:
        card_id=card.get('data-qid')
        card_url=url.rsplit('/',1)[0]+'/'+card_id
        question=questions_by_id.get(card_url)
        if question is None or card_counts[card_id]!=1:
            continue
        data,error=parse_translation(card,question,glyphs)
        if card_id==qid and question['chapter']=='Chapter pending':
            subject,chapter=metadata(tree)
            if subject==question['subject'] and chapter:
                if data is None:
                    data={'fingerprint':question.get('contentFingerprint'),'answer':question['answer'],'source':card_url}
                data['chapter']=chapter
        if data:
            translations[question['id']]=data
        elif card_id==qid:
            failure=error
    return translations,failure


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--year',required=True,type=int,choices=range(2010,2027))
    parser.add_argument('--output-dir',type=Path,default=ROOT/'data/mirror-hinglish')
    parser.add_argument('--id',action='append')
    args=parser.parse_args()
    permission=json.loads((ROOT/'data/reuse-permissions.json').read_text())['questions.examgoal.com']
    if permission.get('reuse')!='allowed':
        raise ValueError('Source reuse permission is required')
    CACHE.mkdir(exist_ok=True)
    args.output_dir.mkdir(parents=True,exist_ok=True)
    file=args.output_dir/f'{args.year}.json.gz'
    glyph_file=args.output_dir/f'{args.year}.svg'
    translations=json.loads(gzip.decompress(file.read_bytes())) if file.exists() else {}
    if glyph_file.exists():
        GLYPHS.update(re.findall(r'<path id="(g[a-f0-9]+)" d="([A-Za-z0-9. ,+-]+)"\/>',glyph_file.read_text()))
    archive=ROOT/'data/mirror-years'
    questions={}
    for filename in (f'{args.year}-extra.json.gz',f'{args.year}.json.gz'):
        path=archive/filename
        if path.exists():
            for q in json.loads(gzip.decompress(path.read_bytes()))['questions']:
                if q.get('solutionSourceUrl') and (not args.id or q['id'] in args.id):
                    questions.setdefault(q['id'],q)
    pdf_file=ROOT/'data/mirror-pdf'/f'{args.year}.json.gz'
    if pdf_file.exists():
        for q in json.loads(gzip.decompress(pdf_file.read_bytes()))['questions']:
            if q.get('solutionSourceUrl') and (not args.id or q['id'] in args.id):
                questions.setdefault(q['id'],q)
    def needs_import(q):
        previous=translations.get(q['id'],{})
        return not (previous.get('prompt') and previous.get('solution')
                    and previous['fingerprint']==q.get('contentFingerprint') and previous['answer']==q['answer'])
    questions_by_id={
        q['solutionSourceUrl']:q for q in questions.values()
        if re.fullmatch(r'https://questions\.examside\.com/past-years/(?:jee|medical)/question/'+
                        re.escape(q['officialId']),q['solutionSourceUrl'])
    }
    failures=Counter()
    def fetch_batch(pool, batch):
        for data_by_id,error in pool.map(lambda q:load_translations(q,questions_by_id),batch):
            if error:
                failures[error]+=1
            for question_id,data in data_by_id.items():
                old=translations.get(question_id,{})
                if old.get('fingerprint')!=data['fingerprint'] or old.get('answer')!=data['answer']:
                    old={}
                translations[question_id]={**old,**data}

    with ThreadPoolExecutor(max_workers=12) as pool:
        # Published editions can lead to neighbouring cards without fetching each separately.
        fetch_batch(pool,[q for q in questions.values() if not needs_import(q)])
        pending=[q for q in questions.values() if needs_import(q)]
        for start in range(0,len(pending),96):
            fetch_batch(pool,[q for q in pending[start:start+96] if needs_import(q)])
    file.write_bytes(gzip.compress(json.dumps(translations,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
    glyph_file.write_text('<svg xmlns="http://www.w3.org/2000/svg"><defs>'+
        ''.join(f'<path id="{key}" d="{path}"/>' for key,path in sorted(GLYPHS.items()))+'</defs></svg>')
    print(args.year,len(questions),sum(bool(q.get('prompt')) for q in translations.values()),
          sum(bool(q.get('solution')) for q in translations.values()),dict(failures),flush=True)


if __name__=='__main__':
    main()
