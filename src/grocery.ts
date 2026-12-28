import {parseIngredient,canonicalAmount,nice,displayIngredient,type Units} from './measure';
export const departments=['Produce','Meat & seafood','Dairy & eggs','Bakery','Pantry','Frozen','Beverages','Household','Other'] as const;
export type Department=typeof departments[number];
export const builtinCategories=['Breakfast','Lunch','Dinner','Appetizers','Side','Soups & stews','Salads','Dessert','Breads & baking','Sauce','Snack','Beverage','Uncategorized'] as const;
export const keyText=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
export interface GroceryPart {text:string;recipeId?:string;recipeTitle?:string;ingredientId?:string;batchId?:string;baseText?:string;originalServings?:number;servings?:number;additional?:boolean}
export function parseQuantity(text:string){
 const parsed=parseIngredient(text);if(!parsed)return null;const a=canonicalAmount(parsed);if(!a)return null;
 const unit=a.dim==='mass'?'g':a.dim==='volume'?'ml':a.dim;
 // Maintain readable original unit for single volume formulas; canonical key permits cross-unit matching.
 return {quantity:a.n,unit,name:parsed.name,key:parsed.key+'|'+a.dim,parsed};
}
export function groceryLabel(parts:GroceryPart[]){
 if(parts.length===1)return parts[0].text;const parsed=parts.map(p=>parseQuantity(p.text)),first=parsed[0];if(!first||!parsed.every(x=>x?.key===first.key))return parts.map(p=>p.text).join(' + ');
 const total=parsed.reduce((n,x)=>n+x!.quantity,0);const raw=first.parsed.amounts[0];let factor=1,unit=first.unit;
 if(raw.dim==='volume'&&unit==='ml'){factor=raw.factor;unit=raw.unit;}else if(raw.dim==='mass'&&unit==='g'){factor=raw.factor;unit=raw.unit;}else if(unit==='count')unit='';
 const n=total/factor;return nice(n)+(unit?' '+unit+(['cup','clove','slice'].includes(unit)&&n!==1?'s':''):'')+' '+first.parsed.key+(unit===''&&n!==1&&!first.parsed.key.endsWith('s')?'s':'');
}
export function groceryDisplay(parts:GroceryPart[],units:Units){return displayIngredient(groceryLabel(parts),1,units);}
export function groupParts(parts:GroceryPart[]){const groups:GroceryPart[][]=[];for(const p of parts){const k=parseQuantity(p.text)?.key;const match=k&&groups.find(g=>parseQuantity(g[0].text)?.key===k);if(match)match.push(p);else groups.push([p]);}return groups;}
export function guessDepartment(text:string):Department{
 const t=keyText(text);
 if(/\b(frozen|ice cream)\b/.test(t))return 'Frozen';
 if(/\b(chicken stock|beef stock|broth|canned|powder|flour|oil|rice|orzo|pasta|sugar|salt|pepper|spice|sauce|mustard|vinegar)\b/.test(t))return 'Pantry';
 if(/\b(milk|cream|butter|cheese|parmesan|gruy[eè]re|egg[s]?|yogurt|buttermilk)\b/.test(t))return 'Dairy & eggs';
 if(/\b(chicken|beef|pork|ham|turkey|steak|bacon|fish|shrimp|salmon|sausage)\b/.test(t))return 'Meat & seafood';
 if(/\b(carrot[s]?|lettuce|onion[s]?|garlic|potato(?:es)?|tomato(?:es)?|lemon[s]?|apple[s]?|herbs?|broccoli|celery|spinach|avocado[s]?)\b/.test(t))return 'Produce';
 if(/\b(bread|brioche|challah|bun[s]?|roll[s]?|pie crust|tortilla[s]?)\b/.test(t))return 'Bakery';
 if(/\b(juice|water|soda|coffee|tea)\b/.test(t))return 'Beverages';
 return 'Other';
}
