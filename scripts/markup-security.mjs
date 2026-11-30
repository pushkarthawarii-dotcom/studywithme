import { Parser } from 'htmlparser2';

const proseTags=new Set('p div strong em b i u sub sup table thead tbody tr td th ul ol li blockquote br'.split(' '));
const svgTags=new Set('svg g use path rect line circle polygon polyline ellipse text'.split(' '));
const svgAttrs=new Set('viewbox width height x y x1 x2 y1 y2 points d transform fill stroke stroke-width cx cy r rx ry font-size'.split(' '));
export const diagramHosts=[
  'app-content.cdn.examgoal.net','neetcare-image.cdn.examgoal.net','imagex.cdn.examgoal.net',
  'gateclass.cdn.examgoal.net','gateclass.static.cdn.examgoal.net',
];

export function httpsUrl(value){
  if(typeof value!=='string'||!/^https:\/\//i.test(value)||/[\s\\]/.test(value))return false;
  try{
    const url=new URL(value);
    return url.protocol==='https:'&&Boolean(url.hostname)&&!url.username&&!url.password;
  }catch{return false;}
}

export function imageUrl(value){
  if(typeof value!=='string')return false;
  if(value==='/circuit.png')return true;
  if(/^\/(?:diagrams|paper-assets|mirror-assets)\/[a-z0-9._/-]+\.(?:svg|png|webp|jpg|jpeg|gif)$/i.test(value)){
    return value.split('/').every(part=>part!=='.'&&part!=='..');
  }
  if(/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))return true;
  return httpsUrl(value)&&diagramHosts.includes(new URL(value).host);
}

function permittedAttribute(tag,name,value){
  if(tag==='img')return ['alt'].includes(name)||name==='loading'&&value==='lazy'
    ||name==='class'&&value==='paper-question'||name==='src'&&imageUrl(value);
  if(name==='href')return tag==='use'&&/^\/mirror-math\.svg#g[a-f0-9]{20}$/.test(value);
  if(name==='class')return tag==='svg'&&value==='pyq-equation';
  return svgTags.has(tag)&&svgAttrs.has(name)&&/^[A-Za-z0-9. ,()+%#-]+$/.test(value);
}

export function validateQuestionMarkup(markup){
  const parser=new Parser({
    onopentag(tag,attributes){
      if(tag!=='img'&&!proseTags.has(tag)&&!svgTags.has(tag))throw new Error('unexpected element '+tag);
      for(const [name,value] of Object.entries(attributes)){
        if(!permittedAttribute(tag,name,value))throw new Error('unexpected attribute '+tag+'.'+name);
      }
      if(tag==='img'&&!attributes.src)throw new Error('image source missing');
    },
    onprocessinginstruction(){throw new Error('unexpected markup instruction');},
  });
  parser.end(markup);
}

export function validatePublishedQuestion(question){
  try{
    if(typeof question.id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(question.id))throw new Error('unexpected question ID');
    for(const markup of [question.promptMarkup,question.promptMarkupHi,question.solutionMarkup,
      question.solutionMarkupHi,...question.optionMarkup??[],...question.optionMarkupHi??[]]){
      if(markup)validateQuestionMarkup(markup);
    }
    for(const src of [question.diagram,question.questionImage,question.solutionDiagram,...question.optionDiagrams??[]]){
      if(src&&!imageUrl(src))throw new Error('unexpected diagram URL');
    }
    if(question.solutionUrl&&!httpsUrl(question.solutionUrl))throw new Error('unexpected solution URL');
  }catch(error){
    throw new Error('Unsafe published markup in '+question.id+' ('+error.message+')',{cause:error});
  }
}
