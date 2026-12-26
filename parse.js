const CARRIERS=[['Blue Shield of California',/blue\s*shield\s*of\s*ca|blueshieldca/i],['Anthem Blue Cross',/anthem/i],['Kaiser Permanente',/kaiser/i],['UnitedHealthcare',/united\s*health\s*care|\buhc\b|myuhc/i],['Aetna',/aetna/i],['Cigna',/cigna/i],['Health Net',/health\s*net/i],['Humana',/humana/i],['Sharp Health Plan',/sharp\s*health/i],['Blue Cross Blue Shield',/blue\s*cross|blue\s*shield|bcbs/i],['Delta Dental',/delta\s*dental/i],['MetLife',/metlife/i],['Guardian',/guardian/i],['Principal',/principal\.com|principal\s*life/i],['VSP',/\bvsp\b|vision\s*service\s*plan/i],['EyeMed',/eyemed/i],['Express Scripts',/express\s*scripts/i],['CVS Caremark',/caremark/i],['Optum Rx',/optum\s*rx/i],['Navitus',/navitus/i],['HealthEquity',/health\s*equity/i],['WEX',/\bwex\b/i],['Fidelity',/fidelity/i]];
function parseCard(text){
  const f={},lines=text.split('\n').map(s=>s.trim()).filter(Boolean),all=lines.join('\n');
  const c=CARRIERS.find(x=>x[1].test(all)); if(c)f.carrier=c[0];
  const get=re=>{const m=all.match(re);return m?m[1].trim():''};
  f.memberId=get(/(?:member|subscriber|identification|\bid)[ \t]*(?:id|number|no\.?|#)?[ \t]*[:#.]?[ \t]*\n?[ \t]*\b((?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]{5,})/i);
  f.group=get(/(?<!rx[ \t]?)(?:group|grp)[ \t]*(?:number|no\.?|#)?[ \t]*[:#.]?[ \t]*((?=[A-Z0-9-]*\d)[A-Z0-9-]{3,})/i);
  f.bin=get(/(?:\b|rx)bin[ \t]*[:#.]?[ \t]*(\d{6})\b/i);
  f.pcn=get(/(?:\b|rx)pcn[ \t]*[:#.]?[ \t]*([A-Z0-9]{2,12})\b/i);
  f.rxgrp=get(/rx[ \t]*(?:grp|group)[ \t]*[:#.]?[ \t]*([A-Z0-9-]{3,})/i);
  f.member=get(/(?:[Mm]ember|MEMBER|[Ss]ubscriber|SUBSCRIBER|[Ii]nsured|[Ee]mployee)(?:[ \t]*(?:Name|NAME|name))?[ \t]*[:\n][ \t]*([A-Z][A-Za-z'.-]+(?:[ \t]+[A-Z][A-Za-z'.-]*){1,3})/);
  const cp=[];
  for(const l of lines){for(const m of l.matchAll(/\b(PCP|primary care|office visit|specialist|urgent care|emergency(?: room)?|\bER\b|generic|brand|deductible|out[- ]of[- ]pocket)\b[^$\d\n]{0,14}(\$[ ]?[\d,]+|\d{1,2}%)/gi))cp.push(m[1]+' '+m[2])}
  f.copays=cp.join('\n');
  const ph=[];
  lines.forEach((l,i)=>{for(const m of l.matchAll(/(?:1[-. ])?\(?\b\d{3}\)?[-. ]?\d{3}[-. ]\d{4}\b/g)){let label=l.slice(0,m.index).replace(/[^A-Za-z&/' ]/g,' ').replace(/\s+/g,' ').trim();if(label.length<3)label=(lines[i-1]||'').replace(/[^A-Za-z&/' ]/g,' ').trim();ph.push((label.slice(-30)||'Phone')+': '+m[0])}});
  f.phones=ph.slice(0,5).join('\n');
  f.edi=get(/(?:\bEDI\b|payer[ \t]*(?:id)?)[ \t]*(?:payer)?[ \t]*(?:id|number|#)?[ \t]*[:#.]?[ \t]*\b((?=[A-Z]*\d)[A-Z0-9]{4,10})\b/i);
  const near=re=>{const l=lines.find(x=>re.test(x));const m=l&&l.match(/(?:1[-. ])?\(?\b\d{3}\)?[-. ]?\d{3}[-. ]\d{4}\b/);return m?m[0]:''};
  f.eligPhone=near(/eligib/i);f.claimStatus=near(/claim.*status/i);f.certPhone=near(/^(?!.*\bfax\b).*(?:pre-?cert|prior auth|pre-?auth)/i);f.certFax=near(/(?:pre-?cert|prior auth|pre-?auth).*\bfax\b|\bfax\b.*(?:pre-?cert|prior auth|pre-?auth)/i);
  if(/dental/i.test(all))f.type='Dental';else if(/vision|eyemed|\bvsp\b/i.test(all))f.type='Vision';else if(/\bHSA\b|\bFSA\b|health savings|flexible spending/i.test(all))f.type='HSA / FSA';else if(f.bin&&!/copay|office|\bPCP\b|medical/i.test(all))f.type='Pharmacy';else f.type='Medical';
  return f;
}
if(typeof module!=='undefined')module.exports=parseCard;
