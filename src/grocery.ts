export const departments=['Produce','Meat & seafood','Dairy & eggs','Bakery','Pantry','Frozen','Beverages','Household','Other'] as const;
export type Department=typeof departments[number];
export const builtinCategories=['Breakfast','Lunch','Dinner','Appetizers','Side','Soups & stews','Salads','Dessert','Breads & baking','Sauce','Snack','Beverage','Uncategorized'] as const;
export const keyText=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
export interface GroceryPart {text:string;recipeId?:string;recipeTitle?:string;ingredientId?:string}
const fractions:Record<string,string>={'¼':'1/4','½':'1/2','¾':'3/4','⅓':'1/3','⅔':'2/3','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'};
const aliases:Record<string,string>={g:'g',gram:'g',grams:'g',kg:'kg',kilogram:'kg',kilograms:'kg',ml:'ml',milliliters:'ml',l:'l',liter:'l',liters:'l',cup:'cup',cups:'cup',tbsp:'tbsp',tablespoon:'tbsp',tablespoons:'tbsp',tsp:'tsp',teaspoon:'tsp',teaspoons:'tsp',oz:'oz',ounce:'oz',ounces:'oz',lb:'lb',lbs:'lb',pound:'lb',pounds:'lb',clove:'clove',cloves:'clove',slice:'slice',slices:'slice'};
export function parseQuantity(text:string){
 const s=text.trim().replace(/[¼½¾⅓⅔⅛⅜⅝⅞]/g,(x,i)=>((i>0&&/\d/.test(text.trim()[i-1]))?' ':'')+fractions[x]);
 // Keep dual measures, ranges, tables, packages and unrecognized units intact rather than guessing.
 const m=s.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s+(.+)$/i);
 if(!m||/[()\d–—]/.test(m[2])||/\b(?:or|to taste|divided|optional)\b/i.test(m[2]))return null;
 const n=m[1].split(/\s+/).reduce((sum,v)=>{const [a,b]=v.split('/').map(Number);return sum+(b===undefined?a:a/b);},0);
 if(!Number.isFinite(n)||n<=0||n>1e9)return null;
 const measured=m[2].match(/^([a-z]+)\s+(.+)$/i);let unit=measured?aliases[measured[1].toLowerCase()]:undefined;let name=unit?measured![2].trim():m[2].trim();
 // Merge only well-known count nouns; unknown packages and preparations remain separate.
 if(!unit){const count=name.match(/^(egg|eggs|carrot|carrots|onion|onions|lemon|lemons|lime|limes|potato|potatoes|tomato|tomatoes|apple|apples|avocado|avocados)$/i);if(!count)return null;name=keyText(name).replace(/(?:oes|s)$/,'');if(/(?:potat|tomat)$/.test(name))name+='o';unit='count';}
 const factor=unit==='kg'||unit==='l'?1000:1;unit=unit==='kg'?'g':unit==='l'?'ml':unit;
 return {quantity:n*factor,unit,name,key:keyText(name)+'|'+unit};
}
export function groceryLabel(parts:GroceryPart[]){if(parts.length===1)return parts[0].text;const parsed=parts.map(p=>parseQuantity(p.text));const first=parsed[0];if(!first||!parsed.every(x=>x?.key===first.key))return parts.map(p=>p.text).join(' + ');const total=parsed.reduce((n,x)=>n+x!.quantity,0);const rounded=Math.round(total*1000000)/1000000;return (Math.abs(total-rounded)>1e-12?'≈ ':'')+rounded+' '+(first.unit==='count'?'':first.unit+(total!==1&&['cup','clove','slice'].includes(first.unit)?'s':'')+' ')+first.name+(first.unit==='count'&&total!==1?(/(?:potato|tomato)$/.test(first.name)?'es':'s'):'');}
export function guessDepartment(text:string):Department{
 const t=keyText(text);
 if(/\b(frozen|ice cream)\b/.test(t))return 'Frozen';
 if(/\b(chicken stock|beef stock|broth|canned|powder|flour|oil|rice|orzo|pasta|sugar|salt|pepper|spice|sauce|mustard|vinegar)\b/.test(t))return 'Pantry';
 if(/\b(milk|cream|butter|cheese|parmesan|gruy[eè]re|egg[s]?|yogurt|buttermilk)\b/.test(t))return 'Dairy & eggs';
 if(/\b(chicken|beef|pork|ham|turkey|steak|bacon|fish|shrimp|salmon|sausage)\b/.test(t))return 'Meat & seafood';
 if(/\b(carrot[s]?|lettuce|onion[s]?|garlic|potato(?:es)?|tomato(?:es)?|lemon[s]?|apple[s]?|herbs?|broccoli|celery|spinach|avocado[s]?)\b/.test(t))return 'Produce';
 if(/\b(bread|bun[s]?|roll[s]?|pie crust|tortilla[s]?)\b/.test(t))return 'Bakery';
 if(/\b(juice|water|soda|coffee|tea)\b/.test(t))return 'Beverages';
 return 'Other';
}
