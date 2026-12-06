"""Create a review package without dependencies, local database or scratch files."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json, hashlib
root=Path(__file__).resolve().parents[1]
out=root/'output'/'DailySteps-Review-Package.zip'
files=[]
for directory in ['src','server','shared','public','scripts','tests','examples','docs','dist']:
    files.extend(p for p in (root/directory).rglob('*') if p.is_file())
for name in ['README.md','PRODUCT.md','DESIGN.md','package.json','package-lock.json','tsconfig.json','vite.config.ts','index.html','requirements-docs.txt','.gitignore','.prettierrc.json','.prettierignore','Start-DailySteps.cmd']:
    files.append(root/name)
files.extend((root/'output'/'pdf').glob('*.pdf'))
files.append(root/'output'/'demo'/'DailySteps-walkthrough.webm')
files.extend(p for p in (root/'test-results').glob('*') if p.is_file() and p.name!='failure.png')
with ZipFile(out,'w',ZIP_DEFLATED,compresslevel=6) as z:
    for file in files:z.write(file,'DailySteps/'+file.relative_to(root).as_posix())
manifest={str(p.relative_to(root)).replace('\\','/'):{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}for p in files}
(root/'output'/'package-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
print(f'Packaged {len(files)} files; {out.stat().st_size/1024/1024:.1f} MB: {out}')
