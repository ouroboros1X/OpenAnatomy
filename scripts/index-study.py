"""Run after prepare:atlas with uberon-basic.obo and the two private pdftotext files (upper limb, handbook)."""
import hashlib, json, re, sys
from pathlib import Path

obo, upper, handbook = map(Path, sys.argv[1:])
assert hashlib.sha256(obo.read_bytes()).hexdigest() == '1f119822dc2dfd7acf973fa1534e692d971064caecae6b7701d3221f1810a397'
def normalize(text):
    return ' '.join(text.lower().split())

def pages(path):
    return [normalize(p) for p in path.read_text().split('\f')]

books = [pages(upper), pages(handbook)]
assert 'clavicle' in books[0][11] and 'patella' in books[1][47]
terms = {}
for block in obo.read_text().split('[Term]\n')[1:]:
    if 'is_obsolete: true' in block:
        continue
    fields = dict(line.split(': ',1) for line in block.splitlines() if ': ' in line)
    label = fields.get('name','').lower()
    uid = fields.get('id','')
    if not uid.startswith('UBERON:'):
        continue
    definition = fields.get('def','').split('" [')[0].strip('"')
    # Avoid comparative, developmental, clinical or broken markup excerpts in an adult atlas.
    if re.search(r'\b(mouse|mice|rat|rodent|dog|cat|fish|birds?|frog|vertebrates?|mammals?|mammalian|species|taxa|taxon|animal|animals|chicken|avian|tetrapods?|larval|primates?|organism|amniotes?|embryo|embryonic|zebrafish|drosophila|amphibians?|reptiles?|homologous|homologue|nonhuman|forelimb|hindlimb|evolution|disease|disorder|cancer|treatment|surgery)\b|[<>\\{}]|http|PMID',definition,re.I):
        definition = ''
    if re.search(r'_|UBERON:|FMA:|zeugopod|stylopod|autopod|paired appendage|pectoral appendage|pelvic appendage|teleost|sapiens|non-human|mammal|primate|homolog|quadruped|paw |pterygi|that is in the (left|right) side|that is on the (left|right) side',definition,re.I):
        continue
    definition = re.sub(r'\s*\[[^\]]*\]', '', definition).strip().replace('..','.')
    if len(definition)>440:
        definition=definition[:440].rsplit('. ',1)[0]+'.' if '. ' in definition[:440] else ''
    if len(definition)>=38:
        terms[label] = [uid,definition]

catalog=json.loads(Path('public/atlas-assets/catalog.json').read_text())
names=set()
muscles=set()
for model in catalog['models']:
    atlas=json.loads(Path('public'+model['manifest']).read_text())
    muscles.update(re.sub('^(left|right) ', '',normalize(p['name'])) for p in atlas['parts'] if p['system']=='muscular')
    names.update(normalize(p['name']) for p in atlas['parts']+atlas['concepts'])

index={}
for name in sorted(names):
    key=re.sub(r'\b(left|right) ', '', name)
    # Do not strip side from a named parent or match via ambiguous synonyms.
    candidates=[name]
    if name.startswith(('left ','right ')) and name.split(' ',1)[1]==key:
        candidates.append(key)
    if key in ('cornua','axis','atlas','body','head','neck','tail','lateral nucleus','medial nucleus','central nucleus','base','apex','trunk','root','surface','fundus','canal','cortex','medulla','anterior division','posterior division'):
        continue
    for term in candidates:
        row={}
        if term in terms:
            row['term']=terms[term]
        elif term in muscles and term+' muscle' in terms:
            row['term']=terms[term+' muscle']
        # Store page numbers only. Never export textbook text.
        if len(term)>=5 and len(term.split())<=8:
            pattern=re.compile(r'(?<!\w)'+re.escape(term)+r'(?!\w)')
            for field,book,first,last in [('upper',books[0],11,304),('general',books[1],16,213)]:
                matches=[(page.count(term),i) for i,page in enumerate(book,1) if first<=i<=last and term in page and pattern.search(page)]
                if matches:
                    row[field]=max(matches,key=lambda t:t[0])[1]
        if row:
            index[term]=row
Path('app/study-index.json').write_text(json.dumps(index,ensure_ascii=False,sort_keys=True,indent=1)+'\n')
print(len(index),'entries',sum('term' in r for r in index.values()),'definitions')
