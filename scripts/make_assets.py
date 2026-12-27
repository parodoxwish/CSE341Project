from pathlib import Path
import math, wave, struct
ROOT=Path(__file__).resolve().parents[1]
out=ROOT/'public'/'pictures'; out.mkdir(parents=True,exist_ok=True)
shapes={
'soap':'<rect x="56" y="80" width="88" height="83" rx="18" fill="#a9c5a1"/><path d="M87 80V62h40v12M87 62h44"/><rect x="75" y="105" width="50" height="31" rx="8" fill="#fffaf0"/><path d="M92 121h17"/><circle cx="147" cy="54" r="9" fill="#d9e7d2"/><circle cx="161" cy="79" r="6" fill="#d9e7d2"/>',
'book':'<path d="M39 53q31-13 61 3 29-16 61-3v108q-30-12-61 0-29-12-61 0z" fill="#e5b475"/><path d="M100 56v105M51 73q19-7 35 1m-35 20q19-7 35 1m28-21q18-8 34-1m-34 22q18-8 34-1"/><path d="M42 169q31-11 58 0 30-11 58 0"/>',
'bag':'<path d="M77 54V44q0-20 23-20t23 20v10" fill="none"/><rect x="46" y="52" width="108" height="122" rx="29" fill="#dcaa76"/><path d="M47 93h107"/><rect x="66" y="115" width="68" height="43" rx="10" fill="#f5d4ac"/><path d="M67 126h66M91 92v11m18-11v11"/><path d="M46 81Q27 90 31 144m123-63q19 9 15 63"/>',
'bag-open':'<path d="M77 55V39q0-16 23-16t23 16v16"/><path d="M48 89V61q52-32 104 0v28" fill="#f6d9b6"/><path d="M46 89h108v60q0 26-29 26H75q-29 0-29-26z" fill="#dcaa76"/><path d="M63 63v25m74-25v25"/><rect x="66" y="117" width="68" height="40" rx="10" fill="#f5d4ac"/>',
'tap':'<path d="M38 69h76q20 0 20 20v15h-27V94H38z" fill="#bccdd0"/><path d="M58 69V47h48M80 47V31m-16 0h33"/><path d="M120 119q-19 24 0 30 19-6 0-30z" fill="#85b7c7"/><path d="M55 165q47 17 94-1" stroke="#a8cbd1"/>',
'hands':'<path d="M39 116l28-18 25 4 18-18q9-10 15-2 3 5-4 13l-12 14 36-13q10-2 12 6 1 6-8 10l-40 20-31 8-30 19" fill="#e8bf99"/><path d="M159 117l-26-16-26 6-20-14q-10-7-15 2-2 6 6 12l15 11-37-8q-11-1-11 7 0 7 10 9l42 15 28 3 26 18" fill="#f2d4af"/><path d="M84 41q-15 19 0 24 15-5 0-24zm33-9q-15 19 0 24 15-5 0-24z" fill="#9ec8d3"/><circle cx="143" cy="69" r="8" fill="#e1ede5"/><circle cx="56" cy="77" r="6" fill="#e1ede5"/>',
'towel':'<path d="M46 51h105v108q-26 17-53 0-26 17-52 0z" fill="#9fb9bf"/><path d="M47 68h103M47 82h103M47 140h103" stroke="#e6efeb"/><path d="M47 159v12m13-9v12m15-11v12m15-13v12m15-12v12m15-9v12m15-9v12m15-13v12"/>',
'tooth':'<path d="M100 58q-39-25-53 8-13 28 8 61 6 11 8 34 3 22 15 7l14-40q8-13 16 0l14 40q12 15 15-7 2-23 8-34 21-33 8-61-14-33-53-8z" fill="#fffdf5"/><path d="M80 59q17 12 38 3" stroke="#c5d7ce"/><path d="M160 30v21m-10-11h20M31 101v15m-7-7h14" stroke="#a7bda5"/>',
'brush':'<rect x="82" y="76" width="30" height="103" rx="15" fill="#b4c5a1"/><path d="M96 77V38q0-10 12-10h20v42H96" fill="#e8e4d4"/><path d="M108 30v37m10-37v37m10-37v37" stroke="#789c9e"/><path d="M96 110v38" stroke="#f9fbf2"/>',
'paste':'<path d="M64 45h71l-8 106H73z" fill="#dbe5d4"/><path d="M73 151h54v20H73z" fill="#89a699"/><path d="M66 45v-15h67v15" fill="#fffaf0"/><path d="M67 80h66l-3 48H70z" fill="#fffaf0"/><path d="M86 103h26m-13-13v26" stroke="#719b8b"/>',
'cup':'<path d="M60 51h81l-10 120H72z" fill="#a6bfc5"/><ellipse cx="101" cy="51" rx="41" ry="10" fill="#dbe7e9"/><path d="M85 86v45" stroke="#ecf5f1"/><path d="M151 48q16 20 0 23-16-3 0-23z" fill="#8bb4c0"/>',
'pencil':'<rect x="32" y="76" width="137" height="69" rx="20" fill="#dbaa77"/><path d="M34 93h132m-21 0v13"/><path d="M53 76l13-33 17 7-10 26" fill="#b9c6a3"/><path d="M65 43l13-13 5 20" fill="#f2d6ae"/><path d="M94 75l4-29 19 3-3 26" fill="#91b5bf"/><path d="M61 120h57" stroke="#f4dbc0"/>',
'yes':'<circle cx="100" cy="100" r="65" fill="#cfdfc8"/><path d="m64 100 24 25 48-54" stroke-width="10"/>',
'no':'<circle cx="100" cy="100" r="65" fill="#efdbcb"/><path d="m75 75 50 50m0-50-50 50" stroke-width="10"/>',
# 新增基础识字与基础数数课程插图（与既有柔和手绘风格保持一致）
'apple':'<path d="M100 58V37q8-12 20-12"/><path d="M102 44q26-18 35 6-18 17-35-6z" fill="#9fbe97"/><path d="M100 63c-22-14-56 4-54 45 2 39 27 65 44 65 7 0 8-5 10-5s3 5 10 5c17 0 42-26 44-65 2-41-32-59-54-45z" fill="#d97b66"/><path d="M68 92q-4 17 4 30" stroke="#f7dcd4" stroke-width="6" fill="none"/>',
'ball':'<circle cx="100" cy="100" r="66" fill="#91b5bf"/><path d="M52 55q48 35 96 0M52 145q48-35 96 0" fill="none" stroke="#f2e7d3" stroke-width="8"/><path d="M100 34v132" fill="none" stroke="#d9b97e" stroke-width="6"/><circle cx="100" cy="100" r="66" fill="none"/>',
'cat':'<path d="M52 82l-10-44 38 22q20-6 40 0l38-22-10 44c12 18 14 48-8 66-20 16-60 16-80 0-22-18-20-48-8-66z" fill="#e5c39c"/><path d="M56 76l-4-23 19 13zm88 0l4-23-19 13z" fill="#f0d7c4" stroke="none"/><circle cx="78" cy="106" r="6" fill="#3e594d" stroke="none"/><circle cx="122" cy="106" r="6" fill="#3e594d" stroke="none"/><path d="M93 121h14l-7 8z" fill="#c98878"/><path d="M100 129q-10 12-20 5m20-5q10 12 20 5" fill="none"/><path d="M35 113l27 4m-25 14l25-2m103-16l-27 4m25 14l-25-2" fill="none"/>',
'num-1':'<rect x="34" y="28" width="132" height="144" rx="26" fill="#e5ede3"/><path d="M84 68l20-16v74m-22 0h44" fill="none" stroke-width="11"/><circle cx="100" cy="151" r="8" fill="#245d50" stroke="none"/>',
'num-2':'<rect x="34" y="28" width="132" height="144" rx="26" fill="#f5e4d9"/><path d="M74 71c0-17 13-25 27-25s27 9 27 24c0 22-35 34-54 56h56" fill="none" stroke-width="11"/><circle cx="86" cy="151" r="8" fill="#9b4b32" stroke="none"/><circle cx="114" cy="151" r="8" fill="#9b4b32" stroke="none"/>',
'num-3':'<rect x="34" y="28" width="132" height="144" rx="26" fill="#eee9d8"/><path d="M75 63c6-12 16-17 28-17 15 0 26 9 26 22s-10 20-26 20h-7m7 0c18 0 28 9 28 22 0 15-12 23-29 23-13 0-24-5-30-15" fill="none" stroke-width="11"/><circle cx="72" cy="151" r="8" fill="#725020" stroke="none"/><circle cx="100" cy="151" r="8" fill="#725020" stroke="none"/><circle cx="128" cy="151" r="8" fill="#725020" stroke="none"/>',
'stars-3':'<polygon points="44,68 51,87 71,88 55,100 61,119 44,108 27,119 33,100 17,88 37,87" fill="#e8c26f"/><polygon points="100,68 107,87 127,88 111,100 117,119 100,108 83,119 89,100 73,88 93,87" fill="#e8c26f"/><polygon points="156,68 163,87 183,88 167,100 173,119 156,108 139,119 145,100 129,88 149,87" fill="#e8c26f"/>'}
for name,content in shapes.items():
    (out/f'{name}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><g stroke="#3e594d" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">{content}</g></svg>',encoding='utf8')
audio=ROOT/'public'/'audio';audio.mkdir(parents=True,exist_ok=True)
for name,freqs in [('correct',[523.25,659.25,783.99]),('try-again',[440,523.25])]:
    rate=22050;duration=.28
    samples=[]
    for i in range(int(rate*duration)):
        t=i/rate;envelope=math.sin(math.pi*t/duration)**2
        value=sum(math.sin(2*math.pi*f*t) for f in freqs)/len(freqs)
        samples.append(struct.pack('<h',int(value*envelope*7000)))
    with wave.open(str(audio/f'{name}.wav'),'wb') as f:f.setparams((1,2,rate,0,'NONE','not compressed'));f.writeframes(b''.join(samples))
print(f'Created {len(shapes)} original SVG illustrations and two feedback sounds.')
