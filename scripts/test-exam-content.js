const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..');
const bundle='assets/exams/2026-12-05/questions.js';
const source=fs.readFileSync(path.join(root,bundle),'utf8');
const {bank,version}=vm.runInNewContext(source+';({bank:IMPORTED_EXAMS,version:IMPORTED_EXAM_VERSION})');
assert.equal(version,'pnmt-2026-12-05');
assert(!fs.existsSync(path.join(root,'assets/exam-data.js')),'Old task bundle remains publicly served');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert(html.includes(bundle));assert(!html.includes('assets/exam-data.js'));
const app=fs.readFileSync(path.join(root,'assets/app.js'),'utf8');
assert(app.includes('const EXAM_CONTENT_VERSION="'+version+'"'));
assert(app.includes('IMPORTED_EXAM_VERSION!==EXAM_CONTENT_VERSION'));
assert(fs.readFileSync(path.join(root,'apps-script/ExamResults.gs'),'utf8').includes('const PNMT_EXAM_VERSION = "'+version+'"'));
let pictures=new Set();
for(const [subject,count] of Object.entries({ukrainian:30,math:22,history:30,english:32,biology:29})){
 const questions=bank[subject];assert.equal(questions.length,count);
 questions.forEach((q,i)=>{
  assert.equal(q.number,i+1);assert(q.promptHtml.length>10);
  const encoded=JSON.stringify(q);assert(!Object.hasOwn(q,'correct'));assert(!Object.hasOwn(q,'answer'));
  assert(!/<script\b|\bon(?:error|click|load)\s*=|javascript:/i.test(encoded),'Active source-page script copied into question');
  for(const m of encoded.matchAll(/assets\/exams\/2026-12-05\/[^"\\\s<>]+/g)){
   const file=path.resolve(root,m[0]);assert(file.startsWith(root+path.sep));assert(fs.existsSync(file),m[0]);pictures.add(m[0]);
  }
  if(q.options){assert.equal(new Set(q.options.map(o=>o.id)).size,q.options.length);assert(q.options.length>=4);}
  if(q.type==='match')assert([3,4].includes(q.rows.length));
 });
}
assert.equal(pictures.size,53);
assert(!/"(?:correct|answerKey|answers|explain|why)"\s*:/.test(source),'Answer keys or explanations leaked into client bundle');
console.log('PASS: December version is consistent, 143 questions, 53 image files, no public keys or source-page scripts, old bundle removed');
