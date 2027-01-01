import pathlib,re,sys
source=pathlib.Path(sys.argv[1]).read_text()
p=pathlib.Path(sys.argv[2])
trace=r"""
const auditActionTrace = process.env.AUDIT_ACTION_TRACE;
function traceCash(before, evaluate, sourceLine) {
  const previous = before.credits, age = before.age, year = before.currentYear;
  const result = evaluate();
  if (auditActionTrace && before.id==="char_1712455000000_1558" && result && (result.credits!==previous || sourceLine===589)) {
    const previousIds = new Set(before.chronicle.map(x=>x.id));
    const added = result.chronicle.filter(x=>!previousIds.has(x.id)).slice(0,20);
    fs.appendFileSync(auditActionTrace, JSON.stringify({sourceLine,age,year,era:before.eraId,planet:before.currentPlanetId,job:before.currentJobId,opening:previous,closing:result.credits,delta:result.credits-previous,nextAge:result.age,nextYear:result.currentYear,chronicle:added,receipt:result.lastBudget?.receipt?.year===result.currentYear && result.currentYear!==year?result.lastBudget.receipt:null})+'\n');
  }
  return result;
}
"""
lines=source.splitlines()
count=0
for i,line in enumerate(lines):
 if i+1==113: continue
 def wrap(m):
  global count
  count+=1
  return 's = traceCash(s,()=>('+m.group(1)+'),'+str(i+1)+');'
 lines[i]=re.sub(r'(?<![\w.])s\s*=\s*([^;\n]+);',wrap,line)
p.write_text('\n'.join(lines[:1])+'\n'+trace+'\n'+'\n'.join(lines[1:])+'\n')
print('Instrumented',count,'assignment sites')
