import { readFileSync } from 'node:fs';
import { Parser } from 'htmlparser2';

const terms=JSON.parse(readFileSync(new URL('../data/hinglish-style.json',import.meta.url),'utf8'));
const patterns=Object.keys(terms).sort((a,b)=>b.length-a.length)
  .map(term=>term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replaceAll(' ','[ \\t]+'));
const glossary=new RegExp('\\b(?:'+patterns.join('|')+')\\b','g');

export function simplifyHinglish(text){
  return text.replace(glossary,match=>terms[match.replace(/[ \t]+/g,' ')]);
}

export function simplifyHinglishMarkup(markup){
  if(!markup||markup.search(glossary)<0)return markup;
  let svgDepth=0;
  let cursor=0;
  const chunks=[];
  const parser=new Parser({
    onopentag(tag){if(tag==='svg')svgDepth++;},
    onclosetag(tag){if(tag==='svg')svgDepth--;},
    ontext(){
      if(svgDepth)return;
      const start=parser.startIndex,end=parser.endIndex+1;
      const original=markup.slice(start,end);
      const edited=simplifyHinglish(original);
      if(edited===original)return;
      chunks.push(markup.slice(cursor,start),edited);
      cursor=end;
    },
  },{decodeEntities:false});
  parser.end(markup);
  return chunks.length?chunks.join('')+markup.slice(cursor):markup;
}

function optionSignature(markup){
  return markup.replace(/(<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>)|<[^>]*>/gi,(_,asset)=>asset??' ')
    .replace(/\s+/g,' ').trim();
}

export function simplifyHinglishOptions(options){
  if(!options)return options;
  const normalized=options.map(simplifyHinglishMarkup);
  return new Set(normalized.map(optionSignature)).size===new Set(options.map(optionSignature)).size?normalized:options;
}

export function simplifyPlainHinglish(question){
  const {hi,promptHi,steps,optionsHi}=question;
  const options=optionsHi?.map(simplifyHinglish);
  return {
    ...question,
    ...(typeof hi==='string'?{hi:simplifyHinglish(hi)}:{}),
    ...(typeof promptHi==='string'?{promptHi:simplifyHinglish(promptHi)}:{}),
    ...(steps?.hi?{steps:{...steps,hi:steps.hi.map(simplifyHinglish)}}:{}),
    ...(options&&new Set(options).size===new Set(optionsHi).size?{optionsHi:options}:{}),
  };
}
