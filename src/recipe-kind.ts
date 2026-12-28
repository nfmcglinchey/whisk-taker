export type RecipeKind='meal'|'component';
type KindInput={title:string;category:string;kind?:RecipeKind;yieldText?:string;servings:number;sourceText?:string};
const componentName=/\b(compound butter|flavou?red butter|chive butter|garlic butter|herb butter|seasoning|spice (?:blend|mix|bomb)|dry rub|marinade|dressing|vinaigrette|syrup|gravy|condiment|aioli|mayonnaise|pesto|salsa|dip|glaze|sauce|stock|broth|dough|frosting|jam|jelly)\b/i;
export function recipeKind(r:KindInput):RecipeKind {
 if(r.kind)return r.kind;
 if(/^(sauces?|condiments?|seasonings?|dressings?|marinades?|ingredients?|components?|spices?|butters?)$/i.test(r.category.trim()))return 'component';
 // A dish "with sauce" is not itself a sauce. Prefer title ending, or an explicit component title.
 const title=r.title.split(/\s+(?:with|served with|over)\s+/i)[0].replace(/\s*[—–-]\s*(?:v\d.*|recipe|homemade).*$/i,'').trim();
 return (componentName.test(title)||/\bbutter$/i.test(title))&&! /\b(chicken|steak|beef|pork|fish|pasta|sandwich|salad|burger|noodles|rice)\b.*\b(?:with|in)\b/i.test(title) && /(?:butter|seasoning|blend|mix|bomb|rub|marinade|dressing|vinaigrette|syrup|gravy|condiment|aioli|mayonnaise|pesto|salsa|dip|glaze|sauce|stock|broth|dough|frosting|jam|jelly)(?:\s*\([^)]*\))?$/i.test(title)?'component':'meal';
}
export function findYield(text:string):string|undefined {
 const match=text.match(/(?:^|\n)\s*(?:yield(?:s)?|makes)\s*[:：]?\s*(\d+(?:[.,]\d+)?(?:\s*[–-]\s*\d+)?\s*(?:cups?|tbsp|tsp|tablespoons?|teaspoons?|[mk]?l|kg|g|grams?|oz|ounces?|pounds?|lbs?|sticks?|jars?|batches?|cookies?|rolls?|pieces?)(?:\s*\([^\n)]*\))?)/im);
 return match?.[1]?.trim()||text.match(/(?:^|\n)\s*(\d+(?:\.\d+)?\s*(?:sticks?|cups?|jars?|batches?))\s*\//im)?.[1];
}
export function recipeYield(r:KindInput):string {return r.yieldText?.trim()||findYield(r.sourceText||'')||'';}
export function validQuantity(s:string):number|null {if(!/^\d+(?:\.\d+)?$/.test(s.trim()))return null;const n=Number(s);return Number.isFinite(n)&&n>=.01&&n<=10000?n:null;}
