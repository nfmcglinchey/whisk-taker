type PrepInput={instructions:string[]|string;sourceText?:string;notes?:string;ingredients?:unknown;equipment?:string[];preparation?:string[]};
export function inferPreparation(r:PrepInput){
 const text=[typeof r.instructions==='string'?r.instructions:r.instructions.join('\n'),r.notes||'',r.sourceText||''].join('\n');
 const tools:[RegExp,string][]=[
 [/\b(?:baking dish|casserole dish|baking pan|\d+\s*[×x]\s*\d+\s*(?:inch|in\b))/i,'Baking dish'],
 [/\b(?:skillet|frying pan|sauté pan|saute pan|brown (?:the )?sausage)\b/i,'Skillet'],
 [/\b(?:saucepan|sauce pan)\b/i,'Saucepan'],[/\b(?:stockpot|large pot|boil (?:the )?pasta)\b/i,'Large pot'],
 [/\b(?:mixing bowl|large bowl|medium bowl|small bowl|in a bowl|in the bowl)\b/i,'Mixing bowl'],
 [/\b(?:whisk|beat (?:the )?eggs)\b/i,'Whisk'],[/\b(?:chop|dice|slice|cut|cube|mince)\b/i,'Knife and cutting board'],
 [/\b(?:bake|oven|broil|preheat)\b/i,'Oven'],[/\b(?:sheet pan|baking sheet|cookie sheet)\b/i,'Baking sheet'],
 [/\b(?:air fry|air fryer)\b/i,'Air fryer'],[/\b(?:blender|blend until smooth)\b/i,'Blender'],[/\bfood processor\b/i,'Food processor'],
 [/\b(?:stand mixer|KitchenAid|electric mixer)\b/i,'Mixer'],[/\b(?:colander|drain (?:the )?pasta)\b/i,'Colander'],
 [/\b(?:grate|grater|zest)\b/i,'Grater or zester'],[/\b(?:rubber spatula|spatula)\b/i,'Spatula'],[/\b(?:tongs)\b/i,'Tongs'],
 [/\b(?:thermometer|internal temperature)\b/i,'Food thermometer'],[/\b(?:foil|aluminum foil)\b/i,'Aluminum foil'],
 [/\b(?:parchment paper)\b/i,'Parchment paper'],[/\b(?:slow cooker|crockpot)\b/i,'Slow cooker'],[/\b(?:Dutch oven)\b/i,'Dutch oven']
 ];
 const equipment=tools.filter(([p])=>p.test(text)).map(([,t])=>t);
 const ing=typeof r.ingredients==='string'?r.ingredients:Array.isArray(r.ingredients)?r.ingredients.map(i=>typeof i==='string'?i:i?.text||'').join('\n'):'';
 if(/\b(?:g|kg|grams?|ounces?|oz|lbs?)\b/i.test(ing))equipment.push('Kitchen scale');
 if(/\b(?:cups?|tbsp|tsp|tablespoons?|teaspoons?|ml)\b/i.test(ing))equipment.push('Measuring cups and spoons');
 const preparation:string[]=[];for(const line of text.split(/\n+/)){for(const sentence of line.trim().split(/(?<=[.!?])\s+/)){if(/\b(?:overnight|thaw|preheat|room temperature|rest (?:for|at least)|refrigerate (?:for|at least)|chill (?:for|at least)|marinate (?:for|at least))\b/i.test(sentence)&&sentence.length<=250&&!preparation.includes(sentence))preparation.push(sentence);}}
 return {equipment:r.equipment??[...new Set(equipment)],preparation:r.preparation??preparation.slice(0,15)};
}
