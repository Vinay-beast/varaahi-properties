export function propertyCategories(value:string):string[] {
 return [...new Set(value.replace(/\\r\\n|\\n|\\r/g,'\n').split(/\r?\n/).map(v=>v.trim()).filter(v=>v&&!/^agricultur(?:al|e)(?:\s+land)?$/i.test(v)))];
}
