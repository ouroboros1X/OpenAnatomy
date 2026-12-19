const escapeText=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');

export interface PatientHandoutPayload {
 structureName:string;
 systemName:string;
 tissueLabel:string;
 plainSummary:string;
 landmarks:string;
 visitNote:string;
 snapshotUrl?:string;
 modelTitle?:string;
}

export function buildPatientHandoutHtml(payload:PatientHandoutPayload):string {
 const safe=(value:string)=>escapeText(value);
 const safeImage=payload.snapshotUrl&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(payload.snapshotUrl)?payload.snapshotUrl:'';
 const date=new Date().toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'});
 return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>${safe(payload.structureName)} · Patient Visual Visit Summary</title>
<style>
body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#0f172a;background:#fff;max-width:820px;margin:32px auto;padding:0 24px;line-height:1.55}
header{border-bottom:2px solid #0f766e;padding-bottom:14px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:flex-end;gap:16px}
h1{margin:0;font-size:24px;color:#0f172a}
.eyebrow{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#0f766e;font-weight:700;margin-bottom:4px}
.date{font-size:13px;color:#475569;text-align:right}
.snapshot{background:#05070b;border-radius:10px;padding:12px;text-align:center;margin:18px 0}
.snapshot img{max-width:100%;max-height:380px;border-radius:6px;object-fit:contain}
.card{background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:14px 18px;margin-bottom:14px}
.card h2{margin:0 0 6px;font-size:15px;color:#0f172a}
.card p{margin:0;color:#334155;font-size:14px}
footer{margin-top:24px;padding-top:12px;border-top:1px solid #cbd5e1;font-size:12px;color:#64748b}
@media print{body{margin:12px}}
</style>
</head>
<body>
<header>
 <div><div class="eyebrow">Patient Visual Education Summary · ${safe(payload.systemName)}</div><h1>${safe(payload.structureName)}</h1></div>
 <div class="date">${safe(date)}<br/>Tissue: ${safe(payload.tissueLabel)}</div>
</header>
${safeImage?`<div class="snapshot"><img src="${safeImage}" alt="${safe(payload.structureName)} 3D view"/></div>`:''}
<section class="card"><h2>What this structure does</h2><p>${safe(payload.plainSummary)}</p></section>
<section class="card"><h2>Anatomical landmarks &amp; nearby context</h2><p>${safe(payload.landmarks)}</p></section>
${payload.visitNote.trim()?`<section class="card"><h2>Care-team visual notes</h2><p>${safe(payload.visitNote.trim())}</p></section>`:''}
<footer>
 Generated locally in Human Atlas (${safe(payload.modelTitle??'Anatomical Reference')}). Zero protected health information (PHI) is stored or uploaded. Educational visual aid for patient counseling only; not a diagnostic medical device.
</footer>
</body>
</html>`;
}
