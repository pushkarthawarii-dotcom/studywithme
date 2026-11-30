export function pageSchema({site,path,title,description,breadcrumbs,kind,resource}){
  const url=site+path;
  const siteId=site+'/#website';
  const publisherId=site+'/#publisher';
  const entities=[];
  if(path==='/'||path==='/about'){
    entities.push(
      {'@type':'Organization','@id':publisherId,name:'StudyWithMe',url:site+'/'},
      {'@type':'WebSite','@id':siteId,name:'StudyWithMe',url:site+'/',publisher:{'@id':publisherId}},
    );
  }
  const page={
    '@type':kind,'@id':url+'#page',url,name:title,description,inLanguage:'en',isPartOf:{'@id':siteId},
  };
  if(breadcrumbs.length>1){
    const breadcrumbId=url+'#breadcrumbs';
    entities.push({
      '@type':'BreadcrumbList','@id':breadcrumbId,
      itemListElement:breadcrumbs.map((crumb,index)=>({
        '@type':'ListItem',position:index+1,name:crumb.name,item:site+crumb.path,
      })),
    });
    page.breadcrumb={'@id':breadcrumbId};
  }
  if(resource){
    const resourceId=url+'#resource';
    page.mainEntity={'@id':resourceId};
    entities.push({
      '@type':'LearningResource','@id':resourceId,url,name:title,description,
      inLanguage:resource.languages,learningResourceType:resource.type,about:resource.topics.map(name=>({'@type':'Thing',name})),
      isAccessibleForFree:true,
      ...(resource.citations?.length?{citation:resource.citations}:{}),
    });
  }
  return {'@context':'https://schema.org','@graph':[...entities,page]};
}

export function encodeLd(value){
  return JSON.stringify(value).replace(/</g,'\\u003c');
}
