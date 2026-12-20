(function(global){
'use strict';
function canonical(value){
 let text=String(value||'').toLowerCase().replace(/[’']/g,"'").replace(/\s+/g,' ').trim();
 const aliases=[[/\bincreases?\b/gi,'inc'],[/\bdecreases?\b/gi,'dec'],[/single\s+crochet/gi,'sc'],[/half\s+double\s+crochet/gi,'hdc'],[/double\s+crochet/gi,'dc'],[/treble\s+crochet/gi,'tr'],[/slip\s+stitch/gi,'sl st'],[/stitches?/gi,'sts'],[/stitch/gi,'st']];
 for(const [pattern,replacement] of aliases)text=text.replace(pattern,replacement);
 return text.replace(/\b(?:round|row|rnd|r)\s*#?\d+\s*[:.)-]?/i,'').replace(/\s+/g,' ').trim();
}
function expandGroups(source){
 let text=source;
 for(let pass=0;pass<12;pass++){
  const next=text.replace(/\(([^()]+)\)\s*(?:x|×|repeat(?:ed)?\s*)\s*(\d+)(?:\s*times?)?/gi,(_,body,n)=>Array(Math.min(80,Number(n)||1)).fill(body).join(', '));
  if(next===text)break;text=next;
 }
 text=text.replace(/\*([^*]+)\*\s*(?:repeat(?:ed)?\s*)?(\d+)\s*times?/gi,(_,body,n)=>Array(Math.min(80,Number(n)||1)).fill(body).join(', '));
 return text.replace(/[()[\]{}]/g,' ').replace(/\s+/g,' ').trim();
}
function analyzeRow(instructions,baseCount){
 const base=Math.max(0,Math.min(240,Math.round(Number(baseCount)||0))),original=canonical(instructions);
 if(!original)return {supported:false,complete:false,baseCount:base,consumed:0,output:0,stitches:[],issues:['Add crochet instructions to analyze this row.']};
 let text=expandGroups(original).replace(/\\s+in\\s+(?:a\\s+)?magic\\s+ring\\b/gi,'');
 text=text.replace(/\b(?:repeat|rep)\s+(?:from\s+)?(?:\*|the\s+beginning\s+of\s+the\s+round).*$/i,'').replace(/\b(?:join|fasten off|finish|turn)\b.*$/i,'');
 text=text.replace(/\b(?:ch|chain)\s*\d+\b/gi,' ').replace(/\b(?:ch|chain)\b/gi,' ');
 text=text.replace(/\b(?:in each|around|all the way around)\b/gi,' around ');
 const segments=text.split(/[,;\n]+|\s+and\s+/).map(x=>x.trim()).filter(Boolean);
 let consumed=0,output=0,recognized=0,baseCursor=0,topCursor=0;const issues=[],stitches=[];
 function add(kind,amount,next,around){
  let n=Math.max(1,Math.min(240,Number(amount)||1));
  if(around&&kind==='dec')n=Math.max(1,Math.floor(base/2));
  else if(around&&kind!=='inc'&&kind!=='dec')n=Math.max(1,base);
  if(kind==='inc'){
   for(let i=0;i<n;i++){const baseIndex=baseCursor++;for(let branch=0;branch<2;branch++)stitches.push({baseIndices:[baseIndex],topIndex:topCursor++,stitch:'inc'});}
   consumed+=n;output+=2*n;return;
  }
  if(kind==='dec'){
   for(let i=0;i<n;i++){stitches.push({baseIndices:[baseCursor,baseCursor+1],topIndex:topCursor++,stitch:'dec'});baseCursor+=2;}
   consumed+=2*n;output+=n;return;
  }
  if(kind==='skip'){baseCursor+=n;consumed+=n;return;}
  const bases=next?Math.max(1,Number(next)):n;
  for(let i=0;i<n;i++){
   const baseIndex=baseCursor+(next?Math.min(bases-1,Math.floor(i*bases/n)):i);
   stitches.push({baseIndices:[baseIndex],topIndex:topCursor++,stitch:kind});
  }
  baseCursor+=bases;consumed+=bases;output+=n;
 }
 for(let segment of segments){
  segment=segment.replace(/^[-•\s]+|[.!]+$/g,'').trim();if(!segment)continue;let m;
  if((m=segment.match(/^(\d+)\s*(sc|hdc|dc|tr|sl\s*st|inc|dec|skip)(?:\s+in\s+(?:the\s+)?next\s+(\d+)\s+sts?)?$/i))){
   const amount=Math.max(1,Math.min(240,Number(m[1])||1)),kind=m[2].replace(/\s+/g,' '),next=m[3]?Math.max(1,Number(m[3])):null;
   add(kind,amount,next,false);recognized++;continue;
  }
  if((m=segment.match(/^(sc|hdc|dc|tr|sl\s*st|inc|dec|skip)(?:\s+in\s+(?:the\s+)?next\s+(\d+)\s+sts?)?(?:\s+(around|evenly))?$/i))){
   const kind=m[1].replace(/\s+/g,' '),next=m[2]?Math.max(1,Number(m[2])):null,around=Boolean(m[3]);
   add(kind,around&&kind==='inc'?base:1,next,around);recognized++;continue;
  }
  if((m=segment.match(/^(\d+)\s+(?:sc|hdc|dc|tr|sl\s*st)\s+in\s+(?:the\s+)?next\s+(\d+)\s+sts?$/i))){
   add('sc',Number(m[1]),Number(m[2]),false);recognized++;continue;
  }
  issues.push('Could not interpret "'+segment+'". Use common shorthand such as 6 sc, inc, dec, or (sc, inc) x 6.');
 }
 const supported=recognized>0&&issues.length===0,complete=supported&&base>0&&consumed===base;
 if(supported&&base>0&&consumed!==base)issues.push('This instruction uses '+consumed+' base stitches, but the previous row has '+base+'.');
 return {supported,complete,baseCount:base,consumed,output,stitches,issues,summary:supported?output+' stitches out · '+consumed+' base stitches used':'Unable to calculate this row'};
}
global.CrochetPatternEngine=Object.freeze({analyzeRow});
})(window);
