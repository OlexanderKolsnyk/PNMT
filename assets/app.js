const CONFIG={
  SHEETS_ENDPOINT:"https://script.google.com/macros/s/AKfycbw0Lj8RtqIamar2h9yXeazFTadYvfIfsTqUpcKcPK1mEi8cV-XqfP97SzwzVKRu-IeN/exec",
  ANALYTICS_ENDPOINT:"https://script.google.com/macros/s/AKfycbw4sVRam4j1jR6TAq7AgqKHczS7NFXvvdI6iFjin1Pu0gS0E5HSGZ_4VHiGMeetojlIUA/exec",
  DEFAULT_DEADLINE:"2026-12-04T23:59",
  DEFAULT_TEST_START:"2026-12-05T10:00",
  DEFAULT_TEST_END:"2026-12-05T14:20",
  TELEGRAM_BOT_USERNAME:"Kolisnyk_academy_bot",
  DEMO_LOGIN:"",
  DEMO_PASSWORD:"",
  LOCAL_DEMO:false
};

// GitHub Pages repositories share an origin, so scope browser state to this site.
// Keep the old unscoped keys untouched for the test site and recovery.
const EXAM_CONTENT_VERSION="pnmt-2026-12-05";
const EXAM_EVENT_ID="2026-12-05";
const SITE_STORAGE_PREFIX="pnmt:"+new URL(".",location.href).pathname+":";
const STORAGE_PREFIX=SITE_STORAGE_PREFIX+EXAM_EVENT_ID+":"+EXAM_CONTENT_VERSION+":";
const STORAGE=Object.fromEntries(Object.entries({
  participants:"probne_nmt_participants_v36",
  settings:"probne_nmt_settings_v36",
  answers:"probne_nmt_answers_v36",
  session:"probne_nmt_session_v37",
  answerTimes:"probne_nmt_answer_times_v38",
  pendingResults:"probne_nmt_pending_results_v39",
  submissionId:"probne_nmt_submission_id_v39",
  registrationId:"probne_nmt_registration_id_v1",
  attribution:"probne_nmt_attribution_v1",
  analyticsVisitorId:"probne_nmt_analytics_visitor_v1",
  visited:"probne_nmt_visited_v4",
  flagged:"probne_nmt_flagged_v4"
}).map(([name,key])=>[name,(["settings","registrationId","attribution","analyticsVisitorId"].includes(name)?SITE_STORAGE_PREFIX:STORAGE_PREFIX)+key]));

const LABELS={
  ukrainian:"Українська мова",
  math:"Математика",
  history:"Історія України",
  english:"Англійська мова",
  biology:"Біологія"
};

if(typeof IMPORTED_EXAM_VERSION==="undefined"||IMPORTED_EXAM_VERSION!==EXAM_CONTENT_VERSION){
  document.body.innerHTML='<main style="max-width:640px;margin:12vh auto;padding:24px;font-family:system-ui"><h1>Оновіть сторінку тестування</h1><p>Завантажено застарілий набір завдань. Оновіть сторінку, щоб відкрити варіант на 5 грудня.</p><button onclick="location.reload()">Оновити сторінку</button></main>';
  throw new Error("Exam content version mismatch");
}
const QUESTION_BANK=IMPORTED_EXAMS;

const LOCAL_TIME_PREVIEW=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?new URLSearchParams(location.search).get("previewTime"):null;
const LOCAL_TIME_OFFSET=LOCAL_TIME_PREVIEW?Date.parse(LOCAL_TIME_PREVIEW)-Date.now():0;
function siteNow(){return Date.now()+LOCAL_TIME_OFFSET}
function countdownParts(target,now=siteNow()){
  const diff=Math.max(0,target-now);
  return {days:Math.floor(diff/86400000),hours:Math.floor((diff%86400000)/3600000),minutes:Math.floor((diff%3600000)/60000),seconds:Math.floor((diff%60000)/1000)};
}
function paintCountdown(target){
  const parts=countdownParts(target);
  Object.entries(parts).forEach(([id,value])=>{const el=document.getElementById(id);if(el)el.textContent=String(value).padStart(2,"0")});
}
function compactCountdown(target){const x=countdownParts(target);return [x.days?`${x.days} дн`:"",`${String(x.hours).padStart(2,"0")}:${String(x.minutes).padStart(2,"0")}:${String(x.seconds).padStart(2,"0")}`].filter(Boolean).join(" ")}

function readStoredSession(){try{const session=JSON.parse(localStorage.getItem(STORAGE.session)||"null");return session?.eventId===EXAM_EVENT_ID?session:null}catch(e){return null}}
const persistedSession=readStoredSession();
const app={
  view:"home",
  user:persistedSession?.user||null,
  stage:persistedSession?.stage||0, // 0 not started, 1 first, 2 break, 3 second, 4 finished
  subject:persistedSession?.subject||"ukrainian",
  questionIndex:Number(persistedSession?.questionIndex)||0,
  secondsLeft:7200,
  breakSeconds:1200,
  timerId:null,
  breakId:null,
  answers:JSON.parse(localStorage.getItem(STORAGE.answers)||"{}"),
  answerTimes:JSON.parse(localStorage.getItem(STORAGE.answerTimes)||"{}"),
  visited:JSON.parse(localStorage.getItem(STORAGE.visited)||"{}"),
  flagged:JSON.parse(localStorage.getItem(STORAGE.flagged)||"{}"),
  stageStartedAt:persistedSession?.stageStartedAt||0,stageEndsAt:persistedSession?.stageEndsAt||0,stage2StartsAt:persistedSession?.stage2StartsAt||0,stage2RulesAccepted:persistedSession?.stage2RulesAccepted===true,attemptStartedAt:persistedSession?.attemptStartedAt||0,warned:{},
  adminToken:null
};


const EXAM_SCHEDULE={login:Date.parse('2026-12-05T09:00:00+02:00'),start:Date.parse('2026-12-05T10:00:00+02:00'),firstEnd:Date.parse('2026-12-05T12:00:00+02:00'),secondStart:Date.parse('2026-12-05T12:20:00+02:00'),end:Date.parse('2026-12-05T14:20:00+02:00')};
const REGISTRATION_DEADLINE=Date.parse('2026-12-04T23:59:00+02:00');
const EXAM_DAY_START=Date.parse('2026-12-05T00:00:00+02:00');
const PUBLIC_END_SCREEN_AT=EXAM_SCHEDULE.end;
const NEXT_EXAM_START=Date.parse('2027-01-09T10:00:00+02:00');
const NEXT_REGISTRATION_DEADLINE=Date.parse('2027-01-08T23:59:00+02:00');
function paintNextExam(now=siteNow()){
  const parts=countdownParts(NEXT_EXAM_START,now);
  for(const [key,value] of Object.entries(parts))setText('next'+key[0].toUpperCase()+key.slice(1),String(value).padStart(2,'0'));
}
function isTestUser(){return app.user?.testAccess===true}
const EMERGENCY_STAGE1_REOPEN_LOGINS=new Set(["pnmt-bef41caf78"]);
function reopenEmergencyStage1IfNeeded(){
  const hasUkrainianAnswer=Object.entries(app.answers).some(([key,value])=>key.startsWith("ukrainian:")&&hasSaved(value));
  if(app.stage!==2||!EMERGENCY_STAGE1_REOPEN_LOGINS.has(app.user?.login)||hasUkrainianAnswer||siteNow()>=EXAM_SCHEDULE.firstEnd)return false;
  app.stage=1;app.subject="ukrainian";app.questionIndex=0;app.stageEndsAt=EXAM_SCHEDULE.firstEnd;app.stage2StartsAt=EXAM_SCHEDULE.secondStart;app.stage2RulesAccepted=false;app.warned={};
  saveExamSession();logEvent("stage_reopened","exam","stage_1_ukrainian_emergency");return true;
}
function updateTestControls(){document.querySelectorAll('[data-test-control]').forEach(button=>{button.hidden=!isTestUser()})}

function getLocalSettings(){
  const x=JSON.parse(localStorage.getItem(STORAGE.settings)||"{}");
  return {
    deadline:CONFIG.DEFAULT_DEADLINE,
    testStart:CONFIG.DEFAULT_TEST_START,
    testEnd:CONFIG.DEFAULT_TEST_END,
    registrationOpen:true,
    socials:x.socials||{math:{telegram:"",instagram:"",tiktok:""}}
  };
}
function saveLocalSettings(s){localStorage.setItem(STORAGE.settings,JSON.stringify(s))}
function getLocalParticipants(){return JSON.parse(localStorage.getItem(STORAGE.participants)||"[]")}
function saveLocalParticipants(v){localStorage.setItem(STORAGE.participants,JSON.stringify(v))}
function esc(s){return String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[m]))}
function uid(){return Math.random().toString(36).slice(2,8)+Date.now().toString(36).slice(-4)}
function randomPass(){const c="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";return Array.from({length:6},()=>c[Math.floor(Math.random()*c.length)]).join("")}
function loginFromName(name){return name.toLowerCase().replace(/[^a-zа-яіїєґ0-9]/gi,"").slice(0,7)+String(Date.now()).slice(-3)}

async function api(payload){
  if(!CONFIG.SHEETS_ENDPOINT) return null;
  const timeoutMs=payload.action==="saveResult"?45000:20000;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const r=await fetch(CONFIG.SHEETS_ENDPOINT,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(payload),signal:controller.signal});
    const data=await r.json();
    if(!data.ok) throw new Error(data.error||"Помилка сервера");
    return data;
  }catch(error){
    if(error?.name==="AbortError")throw new Error("Сервер ще не підтвердив отримання. Сайт збереже відповіді й повторить надсилання.");
    throw error;
  }finally{clearTimeout(timeout)}
}

function safeParse(value,fallback){try{return JSON.parse(value)}catch(error){return fallback}}
const UTM_KEYS=["utm_source","utm_medium","utm_campaign","utm_content","utm_term"];
function captureAttribution(){
  const stored=safeParse(localStorage.getItem(STORAGE.attribution)||"{}",{}),params=new URLSearchParams(location.search),incoming={};
  UTM_KEYS.forEach(key=>{const value=params.get(key);if(value)incoming[key]=value.slice(0,200)});
  if(!stored.first)stored.first={...incoming,initial_referrer:(document.referrer||"").slice(0,500),initial_landing_page:location.href.slice(0,500)};
  if(Object.keys(incoming).length)stored.last={...incoming,current_referrer:(document.referrer||"").slice(0,500),landing_page:location.href.slice(0,500)};
  localStorage.setItem(STORAGE.attribution,JSON.stringify(stored));return stored
}
const ATTRIBUTION=captureAttribution();
function attributionPayload(){const first=ATTRIBUTION.first||{},last=ATTRIBUTION.last||first;return {first_utm_source:first.utm_source||"",first_utm_medium:first.utm_medium||"",first_utm_campaign:first.utm_campaign||"",first_utm_content:first.utm_content||"",first_utm_term:first.utm_term||"",last_utm_source:last.utm_source||"",last_utm_medium:last.utm_medium||"",last_utm_campaign:last.utm_campaign||"",last_utm_content:last.utm_content||"",last_utm_term:last.utm_term||"",initial_referrer:first.initial_referrer||"",initial_landing_page:first.initial_landing_page||""}}
function analyticsId(storage,key,prefix){let value=storage.getItem(key);if(!value){value=prefix+"-"+(crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random().toString(36).slice(2));storage.setItem(key,value)}return value}
const ANALYTICS_VISITOR_ID=analyticsId(localStorage,STORAGE.analyticsVisitorId,"visitor");
const ANALYTICS_SESSION_ID=analyticsId(sessionStorage,STORAGE_PREFIX+"analytics_session_v1","session");
function analyticsSequence(){const key=STORAGE_PREFIX+"analytics_sequence_v1",value=Number(sessionStorage.getItem(key)||"0")+1;sessionStorage.setItem(key,String(value));return value}
function analyticsWeek(date){const current=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()));current.setUTCDate(current.getUTCDate()+4-(current.getUTCDay()||7));const yearStart=new Date(Date.UTC(current.getUTCFullYear(),0,1)),week=Math.ceil((((current-yearStart)/86400000)+1)/7);return current.getUTCFullYear()+"-W"+String(week).padStart(2,"0")}
function analyticsText(value,max=240){return String(value||"").replace(/\s+/g," ").trim().slice(0,max)}
function eventRegistrationId(){return app.user?.registration_id||localStorage.getItem(STORAGE.registrationId)||""}
function logEvent(eventName,eventCategory,target,details={}){
  if(!CONFIG.ANALYTICS_ENDPOINT)return;
  const now=new Date(),last=ATTRIBUTION.last||ATTRIBUTION.first||{},payload={type:"analytics",site:"pnmt",event:eventName,event_category:eventCategory||"engagement",registration_id:eventRegistrationId(),visitor_id:ANALYTICS_VISITOR_ID,session_id:ANALYTICS_SESSION_ID,sequence:analyticsSequence(),client_timestamp:now.toISOString(),week_key:analyticsWeek(now),control_type:details.control_type||"",element_id:details.element_id||"",target:String(target||"").slice(0,200),text:analyticsText(details.text),href:String(details.href||"").slice(0,700),page:(location.pathname+location.search+location.hash).slice(0,500),referrer:(document.referrer||"").slice(0,500),utm_source:last.utm_source||"",utm_medium:last.utm_medium||"",utm_campaign:last.utm_campaign||"",utm_content:last.utm_content||"",details:{event_category:eventCategory||"engagement",target:String(target||"").slice(0,200),control_type:details.control_type||"",element_id:details.element_id||"",text:analyticsText(details.text),href:String(details.href||"").slice(0,700)}},body=JSON.stringify(payload);
  if(navigator.sendBeacon){navigator.sendBeacon(CONFIG.ANALYTICS_ENDPOINT,new Blob([body],{type:"text/plain;charset=utf-8"}));return}
  fetch(CONFIG.ANALYTICS_ENDPOINT,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body,keepalive:true,mode:"no-cors"}).catch(()=>{});
}
function pendingResults(){const items=safeParse(localStorage.getItem(STORAGE.pendingResults)||"[]",[]);return Array.isArray(items)?items.filter(item=>item?.exam_version===EXAM_CONTENT_VERSION&&item?.exam_event_id===EXAM_EVENT_ID):[]}
function savePendingResults(items){if(items.length)localStorage.setItem(STORAGE.pendingResults,JSON.stringify(items));else localStorage.removeItem(STORAGE.pendingResults)}
function createSubmissionId(){return crypto.randomUUID?crypto.randomUUID():"sub-"+Date.now()+"-"+Math.random().toString(36).slice(2)}
function currentSubmissionId(){let id=localStorage.getItem(STORAGE.submissionId);if(!id){id=createSubmissionId();localStorage.setItem(STORAGE.submissionId,id)}return id}
function buildResultPayload(){return {action:"saveResult",fourth_subject:app.user?.fourthSubject,exam_version:EXAM_CONTENT_VERSION,exam_event_id:EXAM_EVENT_ID,client_submission_id:currentSubmissionId(),login:app.user?.login||"",token:app.user?.token||"",answers:app.answers,answer_saved_at:app.answerTimes,attempt_started_at:app.attemptStartedAt?new Date(app.attemptStartedAt).toISOString():"",submitted_at:new Date().toISOString()}}
function queueResult(payload){const items=pendingResults().filter(item=>item.client_submission_id!==payload.client_submission_id);items.push(payload);savePendingResults(items)}
function renderResultResponse(response){
  const results=response?.results||{};
  resultLoading.classList.add("hide");resultLead.classList.remove("hide");resultErrorState.classList.add("hide");resultSuccessContent.classList.remove("hide");retryResultBtn.classList.add("hide");
  if(isTestUser()){
    resultGrid.classList.remove("hide");
    resultGrid.innerHTML=Object.entries(results).map(([s,r])=>{const answered=Number.isFinite(r.answered)?'<div style="font-size:12px;color:var(--muted);margin-top:5px">Надано відповідей: '+r.answered+'/'+r.total+'</div>':"";return '<div class="result"><span>'+LABELS[s]+'</span><br><strong>'+r.points+'/'+r.max+'</strong>'+answered+'</div>'}).join("");
  }else{resultGrid.classList.add("hide");resultGrid.innerHTML=""}
  deliveryState.className="delivery-state ok";deliveryState.textContent=response?.duplicate?"✓ Дані вже були успішно збережені.":"✓ Дані збережено.";
}
function showResultLoading(){
  resultLoading.classList.remove("hide");resultLead.classList.add("hide");resultErrorState.classList.add("hide");resultSuccessContent.classList.add("hide");retryResultBtn.classList.add("hide");
  deliveryState.className="delivery-state hide";deliveryState.textContent="";
}
function showResultSaveError(message){
  resultLoading.classList.add("hide");resultLead.classList.add("hide");resultSuccessContent.classList.add("hide");retryResultBtn.classList.remove("hide");
  resultErrorState.textContent="Не вдалося підтвердити збереження. Відповіді залишаються на цьому пристрої. "+(message||"");resultErrorState.classList.remove("hide");
}
let resultFlushPromise=null,resultFlushShowResult=false,lastResultFlushAt=0,lastResultSaveError="";
const RESULT_RETRY_DELAY=30000+Math.floor(Math.random()*10000);
function renderEndedDeliveryState(){
  const state=document.getElementById("endedDeliveryState"),retry=document.getElementById("endedRetryResultBtn");
  if(!state||!retry)return;
  const pending=pendingResults().length>0;
  state.hidden=!pending;retry.hidden=!pending||Boolean(resultFlushPromise);
  state.className=pending?"status show "+(lastResultSaveError?"err":""):"status hide";
  retry.classList.toggle("hide",!pending||Boolean(resultFlushPromise));
  state.textContent=lastResultSaveError
    ? "Відповіді збережені на цьому пристрої, але сервер ще не підтвердив отримання. "+lastResultSaveError
    : "Зберігаємо ваші відповіді. Не закривайте сторінку, доки сервер не підтвердить отримання.";
}
function flushPendingResults(showResult=false){
  resultFlushShowResult=resultFlushShowResult||showResult;
  if(resultFlushPromise)return resultFlushPromise;
  if(!pendingResults().length){resultFlushShowResult=false;return Promise.resolve(true)}
  lastResultFlushAt=siteNow();lastResultSaveError="";
  resultFlushPromise=Promise.resolve().then(async()=>{
    if(!navigator.onLine||!CONFIG.SHEETS_ENDPOINT)throw new Error("Немає з’єднання із сервером. Перевірте інтернет і повторіть надсилання.");
    for(const item of pendingResults()){
      const response=await api(item);
      savePendingResults(pendingResults().filter(x=>x.client_submission_id!==item.client_submission_id));
      if(resultFlushShowResult)renderResultResponse(response);
    }
    if(!pendingResults().length)localStorage.removeItem(STORAGE.submissionId);
    return true;
  }).catch(error=>{
    lastResultSaveError=error.message;
    if(resultFlushShowResult)showResultSaveError(error.message);
    return false;
  }).finally(()=>{
    resultFlushPromise=null;resultFlushShowResult=false;renderEndedDeliveryState();
  });
  renderEndedDeliveryState();
  return resultFlushPromise;
}

function activeExamStage(){return app.stage===1||app.stage===2||app.stage===3}
function syncExamMode(){document.body.classList.toggle("exam-active",activeExamStage())}
function saveExamSession(){
  if(!app.user)return;
  localStorage.setItem(STORAGE.session,JSON.stringify({version:39,eventId:EXAM_EVENT_ID,user:app.user,stage:app.stage,subject:app.subject,questionIndex:app.questionIndex,stageStartedAt:app.stageStartedAt,stageEndsAt:app.stageEndsAt,stage2StartsAt:app.stage2StartsAt,stage2RulesAccepted:app.stage2RulesAccepted===true,attemptStartedAt:app.attemptStartedAt,checkpointAt:Date.now()}));
}
function armExamGuard(){if(activeExamStage()&&!history.state?.examGuard)history.pushState({examGuard:true},"",location.href)}
function showView(id){
  if(publicEndReached()&&!['ended','tutors','login','register'].includes(id))id='ended';
  if(activeExamStage()&&id!=="exam"&&id!=="subjectChoice"&&!publicEndReached())return;
  app.view=id;
  if(id==='ended'||id==='tutors')document.getElementById('resultModal')?.classList.remove('show');
  document.querySelectorAll(".section").forEach(s=>s.classList.toggle("active",s.id===id));
  document.getElementById('ended')?.setAttribute('aria-hidden',String(id!=='ended'));
  document.querySelectorAll("[data-nav]").forEach(b=>b.classList.toggle("active",b.dataset.nav===id));
  window.scrollTo({top:0,behavior:"smooth"});
  if(id==="tutors") renderSocials();
}
document.querySelectorAll("[data-nav]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.nav)));
function publicEndReached(now=siteNow()){return now>=PUBLIC_END_SCREEN_AT&&!isTestUser()}
let publicEndTransitionRunning=false;
function applyPublicPhase(now=siteNow()){
  const ended=publicEndReached(now);
  document.body.classList.toggle('test-ended',ended);
  document.querySelectorAll('.post-event-only').forEach(element=>{element.hidden=!ended});
  if(!ended){
    if(now>=PUBLIC_END_SCREEN_AT){
      document.querySelectorAll('.post-event-only').forEach(element=>{element.hidden=false});
      if(app.view==='home')showView('ended');
    }
    return false;
  }
  warningToast.classList.remove("show");
  if(activeExamStage()&&!publicEndTransitionRunning){
    publicEndTransitionRunning=true;
    finishWholeTest(true).catch(()=>{}).finally(()=>{publicEndTransitionRunning=false});
  }else if(pendingResults().length&&!resultFlushPromise&&siteNow()-lastResultFlushAt>=RESULT_RETRY_DELAY){
    flushPendingResults(false).catch(()=>{});
  }
  document.getElementById('resultModal')?.classList.remove('show');
  if(!['ended','tutors','register','login'].includes(app.view))showView('ended');
  renderEndedDeliveryState();
  return true;
}
function schedulePublicPhase(){
  const delay=PUBLIC_END_SCREEN_AT-siteNow();
  if(delay<=0){applyPublicPhase();return}
  setTimeout(schedulePublicPhase,Math.min(delay+50,2147483647));
}
function setText(id,value){const element=document.getElementById(id);if(element)element.textContent=value}
function setQuick(items){items.forEach((item,index)=>{setText(`quickTitle${index+1}`,item[0]);setText(`quickText${index+1}`,item[1])})}
function updateLobbyAvailability(now=siteNow()){
  if(!startTestBtn||!lobbyCountdown)return;
  if(isTestUser()){
    startTestBtn.textContent="Запустити першу сесію";startTestBtn.disabled=!rulesAgree.checked;
    lobbyCountdown.hidden=false;lobbyCountdown.textContent="Тестовий доступ активний: обидві сесії можна запускати незалежно від розкладу.";
    return;
  }
  let label="Почати тестування",message="",available=rulesAgree.checked;
  if(now<EXAM_SCHEDULE.start){label=`Почати через ${compactCountdown(EXAM_SCHEDULE.start)}`;message=`Тест почнеться о 10:00. До старту залишилося ${compactCountdown(EXAM_SCHEDULE.start)}.`;available=false}
  else if(now<EXAM_SCHEDULE.firstEnd){label="Почати першу сесію";message="Перша сесія вже доступна."}
  else if(now<EXAM_SCHEDULE.secondStart){label=`Друга сесія через ${compactCountdown(EXAM_SCHEDULE.secondStart)}`;message="Перша сесія завершена. Зараз триває перерва до 12:20.";available=rulesAgree.checked}
  else if(now<EXAM_SCHEDULE.end){label="Почати другу сесію";message="Друга сесія вже доступна."}
  else{label="Тестування завершено";message="Час тестування завершився о 14:20.";available=false}
  startTestBtn.textContent=label;startTestBtn.disabled=!available;
  lobbyCountdown.hidden=false;lobbyCountdown.textContent=message;
}
function updateLoginAvailability(now=siteNow()){
  if(!loginForm||!loginCountdown||!sessionStatus)return;
  const beforeOpen=now<EXAM_SCHEDULE.login;
  loginForm.hidden=false;
  loginCountdown.hidden=!beforeOpen;
  if(now<EXAM_SCHEDULE.login){
    sessionStatus.innerHTML='<strong>Вхід відкриється о 09:00</strong><span>Тест почнеться о 10:00 за київським часом.</span>';
    loginCountdown.textContent=`До початку тесту: ${compactCountdown(EXAM_SCHEDULE.start)} · Увійти можна буде через ${compactCountdown(EXAM_SCHEDULE.login)}.`;
  }else if(now<EXAM_SCHEDULE.start){sessionStatus.innerHTML='<strong>Вхід уже відкрито</strong><span>Увійди, прочитай правила та очікуй початку тесту о 10:00.</span>'}
  else if(now<EXAM_SCHEDULE.end){sessionStatus.innerHTML='<strong>Тестування вже триває</strong><span>Увійди за персональними даними, щоб перейти до доступної сесії.</span>'}
  else{sessionStatus.innerHTML='<strong>НМТ 5 грудня завершено</strong><span>Реєстрацію на 9 січня 2027 вже відкрито. Інформацію про доступ до нового тесту повідомимо в Telegram-боті.</span>'}
}
function updateScheduledExperience(now=siteNow()){
  paintNextExam(now);
  const registerButtons=document.querySelectorAll('[data-nav="register"]');
  const homeRegister=document.getElementById('homeRegisterBtn'),homeLogin=document.getElementById('homeLoginBtn');
  document.body.classList.toggle('registration-closed',now>(now>=PUBLIC_END_SCREEN_AT?NEXT_REGISTRATION_DEADLINE:REGISTRATION_DEADLINE));
  registerButtons.forEach(button=>{button.hidden=false});
  document.querySelectorAll('.exam-day-only').forEach(button=>{button.hidden=now<=REGISTRATION_DEADLINE||now>=PUBLIC_END_SCREEN_AT});
  if(homeLogin){homeLogin.hidden=now<EXAM_DAY_START||now>=PUBLIC_END_SCREEN_AT;homeLogin.classList.toggle('primary',now>=EXAM_DAY_START);homeLogin.classList.toggle('ghost',now<EXAM_DAY_START)}
  if(now<=REGISTRATION_DEADLINE){
    setText('homeEyebrow','Реєстрацію відкрито · 5 грудня 2026');setText('homeTitle','НМТ буде 5 грудня о 10:00');setText('homeLead','Перевір знання, відчуй темп тестування та спокійніше зайди в реальний іспит. Чотири предмети, два етапи та формат, наближений до НМТ.');setText('homePhaseLabel','Реєстрація відкрита до');setText('homePhaseValue','4 грудня 2026 · 23:59');paintCountdown(REGISTRATION_DEADLINE);setQuick([['Заповнити реєстрацію','Телефон і актуальний Telegram обов’язкові.'],['Отримати пароль у Telegram','Після реєстрації перейди до нашого бота.'],['Увійти 5 грудня','Для кожного учасника буде персональний доступ.']]);
  }else if(now<EXAM_SCHEDULE.login){
    setText('homeEyebrow','Сьогодні · 5 грудня 2026');setText('homeTitle','Сьогодні — пробний НМТ');setText('homeLead','Тест почнеться о 10:00 за київським часом. Увійти до особистого кабінету можна буде вже о 09:00.');setText('homePhaseLabel','До початку мультитесту');setText('homePhaseValue',`Вхід відкриється о 09:00 — через ${compactCountdown(EXAM_SCHEDULE.login)}`);paintCountdown(EXAM_SCHEDULE.start);setQuick([['Підготувати логін і пароль','Отримай персональні дані в Telegram-боті після реєстрації.'],['Увійти з 09:00','Вхід відкриється за годину до початку.'],['Почати о 10:00','Кнопка старту активується автоматично.']]);
  }else if(now<EXAM_SCHEDULE.start){
    setText('homeEyebrow','Вхід відкрито');setText('homeTitle','Увійди перед початком');setText('homeLead','Увійди до кабінету, прочитай правила та підтвердь готовність. Розпочати тест можна буде рівно о 10:00.');setText('homePhaseLabel','До початку тесту');setText('homePhaseValue','Кнопка старту активується о 10:00');paintCountdown(EXAM_SCHEDULE.start);setQuick([['Увійти до кабінету','Використай персональні логін і пароль.'],['Прочитати правила','Підтверди ознайомлення галочкою.'],['Дочекатися 10:00','Таймер покаже точний час до старту.']]);
  }else if(now<EXAM_SCHEDULE.firstEnd){
    setText('homeEyebrow','Перший етап триває');setText('homeTitle','Українська мова та математика');setText('homeLead','Перший етап уже розпочався. Увійди до кабінету, щоб продовжити тестування.');setText('homePhaseLabel','До завершення першого етапу');setText('homePhaseValue','О 12:00 етап завершиться автоматично');paintCountdown(EXAM_SCHEDULE.firstEnd);setQuick([['Увійти до кабінету','Час першого етапу вже спливає.'],['Виконати два предмети','Українська мова та математика.'],['Завершити до 12:00','Після цього відповіді першого етапу змінити не можна.']]);
  }else if(now<EXAM_SCHEDULE.secondStart){
    setText('homeEyebrow','Перерва');setText('homeTitle','Перерва до 12:20');setText('homeLead','Перший етап завершено. Відпочинь перед історією України та обраним четвертим предметом.');setText('homePhaseLabel','Другий етап почнеться через');setText('homePhaseValue','Повернутися до першого етапу вже неможливо');paintCountdown(EXAM_SCHEDULE.secondStart);setQuick([['Перший етап завершено','Відповіді збережено.'],['Відпочити до 12:20','Не закривай сторінку тестування.'],['Почати другу сесію','Вона відкриється автоматично.']]);
  }else if(now<EXAM_SCHEDULE.end){
    setText('homeEyebrow','Другий етап триває');setText('homeTitle','Історія України та четвертий предмет');setText('homeLead','Другий етап уже розпочався. Увійди до кабінету, щоб завершити мультитест.');setText('homePhaseLabel','До завершення мультитесту');setText('homePhaseValue','О 14:20 тест завершиться автоматично');paintCountdown(EXAM_SCHEDULE.end);setQuick([['Увійти до кабінету','Час другого етапу вже спливає.'],['Виконати два предмети','Історія України та англійська мова або біологія.'],['Завершити до 14:20','Перевір відповіді перед завершенням.']]);
  }else{
    setText('homeEyebrow','Завершення');setText('homeTitle','Завершуємо мультитест');setText('homeLead','Час вийшов. Зберігаємо відповіді та формуємо результат.');setText('homePhaseLabel','Будь ласка, зачекай');setText('homePhaseValue','Не закривай сторінку ще кілька секунд');paintCountdown(PUBLIC_END_SCREEN_AT);
  }
  if(homeRegister){homeRegister.disabled=false;homeRegister.textContent=now>REGISTRATION_DEADLINE?'Залишити заявку':'Зареєструватися'}
  const registrationLead=document.getElementById('registrationLead');
  if(registrationLead)registrationLead.textContent=now>REGISTRATION_DEADLINE
    ? (now>=PUBLIC_END_SCREEN_AT?'Залиште контакти, щоб дізнатися про наступний пробний НМТ. Дату повідомимо окремо. Заявка не надає доступу до завершеного тестування 5 грудня.':'Основна реєстрація завершена. Ви все одно можете залишити контакти: заявку збережемо як запізнілу, але доступ до цього тестування не надаватиметься.')
    : 'Заявки приймаємо до 4 грудня 2026, 23:59 за київським часом.';
  if(now>=PUBLIC_END_SCREEN_AT){
    if(homeRegister)homeRegister.textContent='Зареєструватися на 9 січня';
    if(registrationLead)registrationLead.textContent=now<=NEXT_REGISTRATION_DEADLINE
      ? 'Реєструємо на пробний НМТ 9 січня 2027. Заповни форму до 8 січня, 23:59 за київським часом.'
      : 'Основний термін реєстрації на 9 січня завершено. Можна залишити контакти для зв’язку з організаторами.';
  }
  updateLoginAvailability(now);updateLobbyAvailability(now);applyPublicPhase(now);
  if(!publicEndReached(now)&&pendingResults().length&&!resultFlushPromise&&siteNow()-lastResultFlushAt>=RESULT_RETRY_DELAY)flushPendingResults(resultModal.classList.contains("show"));
}
document.getElementById("brandHome").addEventListener("click",()=>{if(activeExamStage()&&!publicEndReached()){alert("Спочатку завершіть активний етап тестування.");return}showView(publicEndReached()?"ended":"home")});
updateScheduledExperience();
setInterval(updateScheduledExperience,1000);
schedulePublicPhase();

function validTelegram(v){return /^@[A-Za-z0-9_]{5,32}$/.test(v.trim())}

document.getElementById("registrationForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const box=registrationStatus;
  const telegram=regTelegram.value.trim();
  if(!validTelegram(telegram)){
    box.className="status err show";
    box.textContent="Telegram має бути у форматі @username (5–32 символи після @).";
    return;
  }
  const p={
    action:"register",
    id:uid(),
    name:regName.value.trim(),
    phone:regPhone.value.trim(),
    telegram,
    email:regEmail.value.trim(),
    grade:regGrade.value,
    city:regCity.value.trim(),
    createdAt:new Date().toISOString(),
    ...attributionPayload()
  };
  const submitButton=e.currentTarget.querySelector('button[type="submit"]');
  const submitLabel=submitButton.textContent;submitButton.disabled=true;submitButton.textContent="Надсилаємо заявку…";
  try{
    if(CONFIG.SHEETS_ENDPOINT){
      const res=await api(p);
      if(res.registration_id){localStorage.setItem(STORAGE.registrationId,res.registration_id);logEvent("registration_success","registration","form")}
      box.className="status ok show";
      box.innerHTML=res.late
        ? '<b>Ваші дані збережено.</b><br>Термін основної реєстрації минув. Команда Kolisnyk Academy зможе зв’язатися з вами щодо участі.'
        : `<b>Реєстрацію на НМТ 9 січня 2027 отримано.</b><br>Логін і пароль можна отримати в Telegram-боті.<br><a class="btn primary" style="margin-top:12px" href="https://t.me/${encodeURIComponent(CONFIG.TELEGRAM_BOT_USERNAME)}" target="_blank" rel="noopener">Отримати пароль у Telegram-боті</a>`;e.target.reset();
    }else{
      const list=getLocalParticipants();
      if(list.some(x=>x.email.toLowerCase()===p.email.toLowerCase()||x.telegram.toLowerCase()===p.telegram.toLowerCase())){
        throw new Error("Заявка з таким email або Telegram уже є.");
      }
      p.login=loginFromName(p.name);
      p.password=randomPass();
      p.status="Очікує підтвердження";
      list.push(p);saveLocalParticipants(list);
      box.className="status ok show";
      box.innerHTML=`<b>Демо-реєстрацію збережено локально.</b><br>Логін і пароль можна отримати в Telegram-боті.<br><a class="btn primary" style="margin-top:12px" href="https://t.me/${encodeURIComponent(CONFIG.TELEGRAM_BOT_USERNAME)}" target="_blank" rel="noopener">Отримати пароль у Telegram-боті</a>`;
      e.target.reset();
    }
  }catch(err){
    const message=String(err&&err.message||"Не вдалося надіслати заявку.");
    const completed=/заявк(?:а|у).*вже (?:є|зареєстровано)|already registered|duplicate/i.test(message);
    box.className=`status ${completed?"ok":"err"} show`;
    box.innerHTML=`<b>${completed?"Заявку вже зареєстровано.":message}</b><br>${completed?"Перейдіть у Telegram-бот, щоб отримати логін і пароль.":"Спробуйте ще раз або напишіть менеджеру."}<br><a class="btn telegram-bot-btn" style="margin-top:12px" href="https://t.me/${encodeURIComponent(CONFIG.TELEGRAM_BOT_USERNAME)}" target="_blank" rel="noopener">Перейти в Telegram-бот</a>`;
  }
  finally{submitButton.disabled=false;submitButton.textContent=submitLabel}
});



loginForm.addEventListener("submit",async e=>{
  e.preventDefault();
  const box=loginStatus,login=loginInput.value.trim(),password=passwordInput.value;
  const beforePublicLogin=siteNow()<EXAM_SCHEDULE.login;
  try{
    let user=null;
    if(CONFIG.SHEETS_ENDPOINT){
      const res=await api({action:"login",login,password});
      user=res.user;
    }else if(CONFIG.LOCAL_DEMO){
      if(login===CONFIG.DEMO_LOGIN&&password===CONFIG.DEMO_PASSWORD) user={name:"Демо учасник",login};
      else user=getLocalParticipants().find(x=>x.login===login&&x.password===password);
    }
    if(!user) throw new Error("Невірний логін або пароль.");
    if(user.testAccess!==true&&beforePublicLogin)throw new Error('Вхід відкриється 5 грудня о 09:00 за київським часом.');
    if(user.testAccess!==true&&siteNow()>=EXAM_SCHEDULE.end)throw new Error('Тестування завершено.');
    app.user=user;if(user.registration_id)localStorage.setItem(STORAGE.registrationId,user.registration_id);logEvent("login_success","exam","participant_login");updateTestControls();
    saveExamSession();
    lobbyName.textContent=user.name||user.login||"Учасник";
    box.className="status ok show";box.textContent="Вхід успішний.";
    setTimeout(()=>openSubjectChoice(),300);
  }catch(err){
    const message=beforePublicLogin?'Вхід відкриється 5 грудня о 09:00 за київським часом.':err.message;
    box.className="status err show";box.textContent=message;
    if(beforePublicLogin)alert(message);
  }
});

startTestBtn.addEventListener("click",async()=>{
  if(!rulesAgree.checked){alert("Спочатку підтвердьте, що ознайомилися з правилами.");return}
  if(!app.user)return;
  if(!await lockSubjectChoice())return;
  if(!isTestUser()){
    if(siteNow()<EXAM_SCHEDULE.start){alert('Тестування почнеться 5 грудня о 10:00 за київським часом.');return}
    if(siteNow()>=EXAM_SCHEDULE.end){alert('Тестування завершено.');return}
    if(siteNow()>=EXAM_SCHEDULE.firstEnd){app.stage2StartsAt=EXAM_SCHEDULE.secondStart;syncExamMode();showView('exam');if(siteNow()>=EXAM_SCHEDULE.secondStart){app.stage2RulesAccepted=true;beginStage2()}else startBreak();return}
  }
  app.stage=1;app.subject="math";app.questionIndex=0;
  app.stageStartedAt=Date.now();
  app.attemptStartedAt=app.stageStartedAt;
  app.stageEndsAt=isTestUser()?app.stageStartedAt+7200*1000:EXAM_SCHEDULE.firstEnd;
  // If session 1 is finished early, the break lasts until the planned 12:20 point.
  app.stage2StartsAt=isTestUser()?app.stageStartedAt+(120+20)*60*1000:EXAM_SCHEDULE.secondStart;
  app.warned={};
  logEvent("test_start","exam","stage_1");
  syncExamMode();saveExamSession();armExamGuard();
  startStageTimer();showView("exam");updateSubjects();renderQuestion();
});

function activeSubjects(){return (app.stage===1?["ukrainian","math"]:app.stage===3?["history",app.user?.fourthSubject || "english"]:[]).filter(s=>QUESTION_BANK[s]?.length)}
function updateSubjects(){
  const allowed=activeSubjects();
  document.querySelectorAll(".subject-tab").forEach(b=>{
    b.hidden=["english","biology"].includes(b.dataset.subject)&&b.dataset.subject!==app.user?.fourthSubject;
    b.disabled=!allowed.includes(b.dataset.subject)||!(QUESTION_BANK[b.dataset.subject]?.length);
    b.classList.toggle("active",b.dataset.subject===app.subject);
  });
  if(!allowed.includes(app.subject)&&allowed.length){app.subject=allowed[0];app.questionIndex=0}
}
document.querySelectorAll(".subject-tab").forEach(b=>b.addEventListener("click",()=>{
  if(b.disabled||!allowQuestionLeave())return;
  app.subject=b.dataset.subject;app.questionIndex=0;saveExamSession();updateSubjects();renderQuestion();
}));

function fmtTime(s){s=Math.max(0,Math.ceil(s));const h=Math.floor(s/3600),m=Math.floor((s%3600)/60),x=s%60;return[h,m,x].map(v=>String(v).padStart(2,"0")).join(":")}
function showTimeWarning(seconds){
  const labels={600:"До завершення сесії залишилося 10 хвилин",300:"До завершення сесії залишилося 5 хвилин",60:"До завершення сесії залишилася 1 хвилина"};
  if(!labels[seconds]||app.warned[`${app.stage}:${seconds}`])return;
  app.warned[`${app.stage}:${seconds}`]=true;warningToast.textContent=labels[seconds];warningToast.classList.add("show");
  timerText.closest(".timer")?.classList.toggle("urgent",seconds<=300);
  setTimeout(()=>warningToast.classList.remove("show"),6500);
}
timerToggle.addEventListener("click",()=>{
  const hidden=timerToggle.classList.toggle("time-hidden");
  timerToggle.setAttribute("aria-pressed",String(hidden));timerToggle.title=hidden?"Показати таймер":"Приховати таймер";
  timerText.classList.toggle("hide",hidden);timerHiddenLabel.classList.toggle("hide",!hidden);
});
function startStageTimer(){
  clearInterval(app.timerId);
  const update=()=>{
    app.secondsLeft=Math.max(0,Math.ceil((app.stageEndsAt-Date.now())/1000));timerText.textContent=fmtTime(app.secondsLeft);
    [600,300,60].forEach(x=>{if(app.secondsLeft>0&&app.secondsLeft<=x)showTimeWarning(x)});
    if(app.secondsLeft<=0){clearInterval(app.timerId);if(app.stage===1)startBreak(true);else finishWholeTest(true)}
  };
  update();app.timerId=setInterval(update,1000);
}
function startBreak(automatic=false){
  logEvent("stage_complete","exam",automatic?"stage_1_automatic":"stage_1_manual");
  app.stage=2;app.stage2RulesAccepted=false;secondStageAgree.checked=false;clearInterval(app.timerId);syncExamMode();saveExamSession();breakModal.classList.add("show");
  app.stage2StartsAt=Math.max(app.stage2StartsAt||0,Date.now()+1000);
  const update=()=>{app.breakSeconds=Math.max(0,Math.ceil((app.stage2StartsAt-siteNow())/1000));breakTimerText.textContent=fmtTime(app.breakSeconds);const timeOpen=isTestUser()||siteNow()>=EXAM_SCHEDULE.secondStart;secondStageAgree.disabled=!timeOpen;skipBreakBtn.disabled=!timeOpen||!secondStageAgree.checked;secondStageGate.textContent=timeOpen?"Поставте галочку, щоб відкрити другу сесію.":`Друга сесія відкриється о 12:20 — через ${fmtTime(app.breakSeconds)}.`};
  clearInterval(app.breakId);update();app.breakId=setInterval(update,1000);
}
async function beginStage2(){
  if(!app.user)return;
  if(!await lockSubjectChoice())return;
  if(!isTestUser()&&siteNow()<EXAM_SCHEDULE.secondStart){alert("Друга сесія відкриється о 12:20 за київським часом.");return}
  if(!app.stage2RulesAccepted&&!secondStageAgree.checked){alert("Спочатку підтвердьте, що ознайомилися з правилами другої сесії.");return}
  app.stage2RulesAccepted=true;
  clearInterval(app.breakId);breakModal.classList.remove("show");app.stage=3;app.subject="history";app.questionIndex=0;
  app.stageStartedAt=Date.now();if(!app.attemptStartedAt)app.attemptStartedAt=app.stageStartedAt;app.stageEndsAt=isTestUser()?app.stageStartedAt+7200*1000:EXAM_SCHEDULE.end;app.warned={};
  logEvent("test_start","exam","stage_2");syncExamMode();saveExamSession();armExamGuard();updateSubjects();startStageTimer();renderQuestion();showView("exam");
}
secondStageAgree.addEventListener("change",()=>{const timeOpen=isTestUser()||siteNow()>=EXAM_SCHEDULE.secondStart;skipBreakBtn.disabled=!timeOpen||!secondStageAgree.checked});
skipBreakBtn.addEventListener("click",beginStage2);
startStage2TestBtn.addEventListener("click",()=>{if(!isTestUser())return;if(!rulesAgree.checked){alert("Спочатку підтвердьте, що ознайомилися з правилами.");return}app.stage2RulesAccepted=true;beginStage2()});
async function resetParticipantProgress(){
  if(!isTestUser())return;
  if(pendingResults().length){alert("Дочекайтеся збереження попереднього результату.");return}
  try{await api({action:"resetTestSubject",login:app.user.login,token:app.user.token});app.user.fourthSubject=null;app.user.startedAt=null}catch(error){alert(error.message);return}
  clearInterval(app.timerId);clearInterval(app.breakId);
  app.stage=0;app.subject="ukrainian";app.questionIndex=0;app.secondsLeft=7200;app.breakSeconds=1200;app.stage2RulesAccepted=false;app.answers={};app.answerTimes={};app.visited={};app.flagged={};app.attemptStartedAt=0;app.warned={};localStorage.removeItem(STORAGE.submissionId);
  localStorage.removeItem(STORAGE.answers);localStorage.removeItem(STORAGE.answerTimes);localStorage.removeItem(STORAGE.session);localStorage.removeItem(STORAGE.visited);localStorage.removeItem(STORAGE.flagged);syncExamMode();
  breakModal.classList.remove("show");resultModal.classList.remove("show");rulesAgree.checked=false;lobbyName.textContent=app.user?.name||app.user?.login||"Учасник";openSubjectChoice();
}
resetProgressBtn.addEventListener("click",resetParticipantProgress);
function keyFor(s,i){return `${s}:${i}`}
function normalizedAnswer(value){
  if(Array.isArray(value)&&!value.some(item=>item!==null&&item!==""&&item!==undefined))value=null;
  if(value===""||value===undefined)value=null;
  return JSON.stringify(value)
}
function hasUnsavedDraft(){
  if(!(app.stage===1||app.stage===3)||!QUESTION_BANK[app.subject]?.[app.questionIndex])return false;
  try{return normalizedAnswer(readAnswer())!==normalizedAnswer(app.answers[keyFor(app.subject,app.questionIndex)])}catch(error){return false}
}
function allowQuestionLeave(){return !hasUnsavedDraft()||confirm("Ви змінили відповідь, але не натиснули «Зберегти відповідь». Перейти далі без збереження?")}
function hasSaved(v){
  if(Array.isArray(v))return v.length>0&&v.some(x=>x!==null&&x!==""&&x!==undefined);
  return v!==undefined&&v!==null&&v!==""
}
function typeName(t){return {single:"Вибір однієї відповіді",match:"Установлення відповідності",number:"Коротка числова відповідь",sequence:"Хронологічна послідовність",group:"Вибір відповіді в кожній групі",multi:"Три правильні відповіді"}[t]||"Завдання"}
function optionBody(option){return option.html||option.text||option.id}
function answerControls(q,saved){
  if(q.type==="single"){
    const imageMode=q.optionLayout!=="inline"&&q.options.some(o=>o.html&&(o.html.includes("<img")||o.html.includes("<svg")));
    return `<div class="answers ${imageMode?"image-options":""}">${q.options.map(o=>`<label class="answer"><input type="radio" name="ans" value="${esc(o.id)}" ${saved===o.id?"checked":""}><span class="option-id">${esc(o.id)}</span><span class="option-body">${optionBody(o)}</span></label>`).join("")}</div>`;
  }
  if(q.type==="group")return q.groups.map((g,i)=>`<fieldset class="group-answer"><legend>${esc(g.label)}</legend>${g.options.map((o,j)=>`<label><input type="radio" name="group${i}" value="${j+1}" ${saved?.[i]===String(j+1)?"checked":""}> <b>${j+1}.</b> ${esc(o)}</label>`).join("")}</fieldset>`).join("");
  if(q.type==="number")return `<div class="field numeric"><label>Ваша відповідь</label><input id="numericAnswer" value="${esc(saved??"")}" inputmode="decimal" placeholder="Введіть число"></div>`;
  if(q.type==="match"){
    const values=Array.isArray(saved)?saved:Array(q.rows.length).fill("");
    return `<div class="match-layout"><div class="match-grid-v4">${q.rows.map((row,i)=>`<div class="match-row-v4"><div class="row-copy"><b>${i+1}.</b> ${row}</div><select class="matchSel" data-i="${i}" onchange="enforceUniqueMatch(this)"><option value="">Оберіть відповідь</option>${q.options.map(o=>`<option value="${esc(o.id)}" ${values[i]===o.id?"selected":""}>${esc(o.id)}</option>`).join("")}</select></div>`).join("")}</div><div class="choice-bank">${q.options.map(o=>`<div><b>${esc(o.id)}</b><span>${optionBody(o)}</span></div>`).join("")}</div></div>`;
  }
  if(q.type==="sequence"){
    const values=Array.isArray(saved)?saved:Array(4).fill("");
    return `<div class="choice-bank">${q.options.map(o=>`<div><b>${esc(o.id)}</b><span>${optionBody(o)}</span></div>`).join("")}</div><div class="sequence-list">${[0,1,2,3].map(i=>`<label class="sequence-row"><b>${i+1}-ша</b><select class="orderSel" data-i="${i}"><option value="">Оберіть</option>${q.options.map(o=>`<option value="${esc(o.id)}" ${values[i]===o.id?"selected":""}>${esc(o.id)}</option>`).join("")}</select></label>`).join("")}</div>`;
  }
  if(q.type==="multi"){
    const values=Array.isArray(saved)?saved:[];
    return `<div class="answers">${q.options.map(o=>`<label class="answer"><input type="checkbox" name="multi" value="${esc(o.id)}" ${values.includes(o.id)?"checked":""}><span class="option-id">${esc(o.id)}</span><span class="option-body">${optionBody(o)}</span></label>`).join("")}</div><div class="notice">Оберіть рівно три варіанти.</div>`;
  }
  return "";
}
function enforceUniqueMatch(source){
  const selects=[...document.querySelectorAll(".matchSel")];
  if(source&&source.value&&selects.some(x=>x!==source&&x.value===source.value)){
    source.value="";alert("Цю відповідь уже вибрано для іншого рядка.");
  }
  const used=new Set(selects.map(x=>x.value).filter(Boolean));
  selects.forEach(select=>[...select.options].forEach(option=>{option.disabled=Boolean(option.value&&used.has(option.value)&&select.value!==option.value)}));
}
function renderQuestion(){
  if(!(app.stage===1||app.stage===3))return;updateSubjects();const q=QUESTION_BANK[app.subject]?.[app.questionIndex];if(!q)return;
  const key=keyFor(app.subject,app.questionIndex);app.visited[key]=true;localStorage.setItem(STORAGE.visited,JSON.stringify(app.visited));
  questionTitle.textContent=`${LABELS[app.subject]} · завдання ${q.number}`;typePill.textContent=typeName(q.type);
  questionContent.classList.remove("ukrainian-letter-highlights","history-cartoon-options","ukrainian-wide-match");
  questionContent.classList.toggle("ukrainian-linear-options",app.subject==="ukrainian"&&q.number<=25);
  const saved=app.answers[key];questionContent.innerHTML=`<article class="question-card imported-question"><div class="source-toolbar"><b>${esc(q.source)}</b><span></span></div>${q.promptHtml}</article>${answerControls(q,saved)}`;
  savedMessage.classList.remove("show");
  if(q.type==="match")enforceUniqueMatch();
  if(q.type==="multi")document.querySelectorAll('input[name="multi"]').forEach(ch=>ch.addEventListener("change",()=>{const selected=[...document.querySelectorAll('input[name="multi"]:checked')];if(selected.length>3){ch.checked=false;alert("У цьому завданні можна вибрати лише три відповіді.")}}));
  renderPalette();
}
function readAnswer(){
  const q=QUESTION_BANK[app.subject][app.questionIndex];
  if(q.type==="single"){const x=document.querySelector('input[name="ans"]:checked');return x?x.value:null}
  if(q.type==="group")return q.groups.map((_,i)=>document.querySelector(`input[name="group${i}"]:checked`)?.value||null);
  if(q.type==="number")return numericAnswer.value.trim().replace(".",",");
  if(q.type==="match"){const a=[];document.querySelectorAll(".matchSel").forEach(x=>a[Number(x.dataset.i)]=x.value||null);return a}
  if(q.type==="sequence"){const a=[];document.querySelectorAll(".orderSel").forEach(x=>a[Number(x.dataset.i)]=x.value||null);return a}
  if(q.type==="multi")return [...document.querySelectorAll('input[name="multi"]:checked')].map(x=>x.value).sort();
  return null;
}
function saveCurrentAnswer(show=true){
  if(!(app.stage===1||app.stage===3)||!QUESTION_BANK[app.subject]?.length)return;
  const v=readAnswer(),key=keyFor(app.subject,app.questionIndex);app.answers[key]=v;app.answerTimes[key]=new Date().toISOString();localStorage.setItem(STORAGE.answers,JSON.stringify(app.answers));localStorage.setItem(STORAGE.answerTimes,JSON.stringify(app.answerTimes));saveExamSession();logEvent("answer_save","exam",app.subject+":"+(app.questionIndex+1));
  if(show){savedMessage.classList.add("show");setTimeout(()=>savedMessage.classList.remove("show"),1400)}renderPalette();
}
saveAnswerBtn.addEventListener("click",()=>saveCurrentAnswer(true));
questionContent.addEventListener("change",e=>{if(e.target.matches(".orderSel")&&e.target.value){document.querySelectorAll(".orderSel").forEach(x=>{if(x!==e.target&&x.value===e.target.value)x.value=""})}if(e.target.matches(".matchSel"))enforceUniqueMatch(e.target)});
function renderPalette(){
  palette.innerHTML="";(QUESTION_BANK[app.subject]||[]).forEach((q,i)=>{
    const key=keyFor(app.subject,i),b=document.createElement("button");b.className="qbtn";b.textContent=i+1;
    if(hasSaved(app.answers[key]))b.classList.add("savedQ");else if(app.visited[key])b.classList.add("visitedQ");if(i===app.questionIndex)b.classList.add("current");
    b.setAttribute("aria-label",`Завдання ${i+1}`);
    b.onclick=()=>{if(i===app.questionIndex||allowQuestionLeave()){app.questionIndex=i;saveExamSession();renderQuestion()}};palette.appendChild(b);
  });
}

document.querySelectorAll(".exam-tab").forEach(b=>b.addEventListener("click",()=>{
  if(b.dataset.examtab!=="examview"&&!allowQuestionLeave())return;
  document.querySelectorAll(".exam-tab").forEach(x=>x.classList.toggle("active",x===b));
  document.getElementById("examview").classList.toggle("hide-view",b.dataset.examtab!=="examview");
  reference.classList.toggle("active",b.dataset.examtab==="reference");
  instruction.classList.toggle("active",b.dataset.examtab==="instruction");
}));

function stageMissing(){
  const out=[];activeSubjects().forEach(subject=>{const numbers=[];QUESTION_BANK[subject].forEach((q,i)=>{if(!hasSaved(app.answers[keyFor(subject,i)]))numbers.push(i+1)});if(numbers.length)out.push({subject,numbers})});return out
}
function openFinishModal(auto=false){
  if(!auto&&!allowQuestionLeave())return;
  const miss=stageMissing(),total=miss.reduce((sum,item)=>sum+item.numbers.length,0);
  finishTitle.textContent=app.stage===1?"Перевірка першого етапу":"Перевірка перед завершенням";
  finishSummary.textContent=total?'Не збережено відповідей: '+total+'. Натисніть номер, щоб повернутися до завдання, або підтвердьте завершення.':"Усі завдання активного етапу мають збережені відповіді. Після підтвердження повернутися буде неможливо.";
  finishMissing.innerHTML=miss.map(item=>'<section class="missing-group"><strong>'+esc(LABELS[item.subject])+'</strong><div class="missing-buttons">'+item.numbers.map(number=>'<button class="missing-jump" data-subject="'+item.subject+'" data-index="'+(number-1)+'">'+number+'</button>').join("")+'</div></section>').join("");
  finishModal.classList.add("show");
}
finishStageBtn.addEventListener("click",()=>openFinishModal(false));
finishMissing.addEventListener("click",event=>{const button=event.target.closest(".missing-jump");if(!button)return;finishModal.classList.remove("show");app.subject=button.dataset.subject;app.questionIndex=Number(button.dataset.index);saveExamSession();updateSubjects();renderQuestion();showView("exam")});
cancelFinish.addEventListener("click",()=>finishModal.classList.remove("show"));
confirmFinish.addEventListener("click",()=>{
  finishModal.classList.remove("show");
  if(app.stage===1)startBreak();else finishWholeTest()
});

function maxQuestion(q){if(q.type==="number")return 2;if(q.type==="match")return q.rows.length;if(q.type==="sequence"||q.type==="multi")return 3;return 1}
async function finishWholeTest(automatic=false){
  clearInterval(app.timerId);clearInterval(app.breakId);app.stage=4;saveExamSession();syncExamMode();
  breakModal.classList.remove("show");finishModal.classList.remove("show");warningToast.classList.remove("show");
  showResultLoading();
  resultModal.classList.add("show");
  const payload=buildResultPayload();queueResult(payload);logEvent("test_complete","exam",automatic?"automatic":"manual");
  const sent=await flushPendingResults(true);
  if(sent){localStorage.removeItem(STORAGE.session)}
  else{showResultSaveError("Відповіді залишилися в локальній черзі та не втрачені.")}
}
repeatTestBtn.addEventListener("click",resetParticipantProgress);resultHome.addEventListener("click",()=>{resultModal.classList.remove("show");showView(publicEndReached()?"ended":"home")});
retryResultBtn.addEventListener("click",async()=>{showResultLoading();const sent=await flushPendingResults(true);if(sent)localStorage.removeItem(STORAGE.session)});
document.getElementById("endedRetryResultBtn").addEventListener("click",()=>flushPendingResults(false));
telegramResultBtn.href=`https://t.me/${CONFIG.TELEGRAM_BOT_USERNAME}`;

/* Соцмережі */
function socialIcon(name){
  const paths={telegram:'<path d="M21 3 3.8 9.6c-1.2.5-1.2 1.2-.2 1.5l4.4 1.4 1.7 5.2c.2.7.1 1 .8 1 .5 0 .8-.2 1-.5l2.5-2.4 5 3.7c.9.5 1.6.2 1.8-.9L23 4.5C23.3 3.2 22.5 2.6 21 3Z"/>',instagram:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/>',tiktok:'<path d="M15 4v10.2a4.2 4.2 0 1 1-3.6-4.1M15 4c.8 2.5 2.3 3.8 5 4"/>',site:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',viber:'<path d="M5 4.8A10.5 10.5 0 0 1 19 5c2.2 2.2 2.4 7.5.7 10.2-1.5 2.3-4.8 3.8-8 3.4L7 21v-3.7C3.6 14.8 2.6 8.3 5 4.8Z"/>',youtube:'<path d="M21 8.2a2.7 2.7 0 0 0-1.9-1.9C17.4 5.8 12 5.8 12 5.8s-5.4 0-7.1.5A2.7 2.7 0 0 0 3 8.2 28 28 0 0 0 2.5 12 28 28 0 0 0 3 15.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.1.5 7.1.5s5.4 0 7.1-.5a2.7 2.7 0 0 0 1.9-1.9 28 28 0 0 0 .5-3.8 28 28 0 0 0-.5-3.8Z"/><path d="m10 9 5 3-5 3Z"/>'};
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+(paths[name]||paths.site)+'</svg>';
}
function socialButton(name,label,url){return url?'<a class="social" target="_blank" rel="noopener" href="'+esc(url)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+socialIcon(name)+'</a>':''}
function renderSocials(settings=getLocalSettings()){
  const defaults={math:{telegram:"https://t.me/kolisnyk_academy",tiktok:"https://www.tiktok.com/@kolisnyk_academy",site:"https://olexanderkolsnyk.github.io/Kolisnyk-Academy/",viber:"https://r.mssg.me/m/697bfcc0610fc48495b6ee1d",instagram:"https://www.instagram.com/kolisnyk_academy",youtube:"https://www.youtube.com/@kolisnyk_academy"}};
  const s=settings.socials||{},merge=(base,values)=>({...base,...Object.fromEntries(Object.entries(values||{}).filter(([,value])=>value))}),m=merge(defaults.math,s.math);
  const target=document.getElementById("mathSocials");if(!target)return;
  target.innerHTML=socialButton("telegram","Telegram Kolisnyk Academy",m.telegram)+socialButton("tiktok","TikTok Kolisnyk Academy",m.tiktok)+socialButton("site","Сайт Kolisnyk Academy",m.site)+socialButton("viber","Viber Kolisnyk Academy",m.viber)+socialButton("instagram","Instagram Kolisnyk Academy",m.instagram)+socialButton("youtube","YouTube Kolisnyk Academy",m.youtube);
}
renderSocials();

const prepMessages={
  "НМТ":"<strong>Добре.</strong> У чаті уточнимо стартовий рівень, бажаний бал і термін підготовки.",
  "Школа":"<strong>Добре.</strong> Уточнимо клас, складні теми та підберемо комфортний темп занять.",
  "Поглиблено":"<strong>Добре.</strong> З’ясуємо напрям і запропонуємо викладача для сильнішої програми.",
  "Порада":"<strong>Це нормально.</strong> Менеджер поставить кілька коротких запитань і допоможе визначитися."
};
document.querySelectorAll("[data-prep-goal]").forEach(button=>button.addEventListener("click",()=>{
  document.querySelectorAll("[data-prep-goal]").forEach(item=>item.classList.remove("active"));
  button.classList.add("active");
  const recommendation=document.getElementById("prepRecommendation");if(recommendation)recommendation.innerHTML=prepMessages[button.dataset.prepGoal]||prepMessages.Порада;
}));

document.addEventListener("click",event=>{
  const control=event.target.closest("button,a");if(!control||control.disabled||control.getAttribute("aria-disabled")==="true")return;
  const href=control.getAttribute("href")||"",nav=control.dataset.nav||"",target=control.id||nav||href||control.textContent.trim().slice(0,80);
  let eventName=control.tagName==="A"?"link_click":"button_click",category="navigation";
  if(control.id==="telegramResultBtn"){eventName="result_telegram_click";category="result"}
  else if(control.id==="mobileSupport"){eventName="support_click";category="support"}
  else if(nav==="tutors"){eventName="preparation_open";category="preparation"}
  else if(/t\.me\/kolisnyk_academy/.test(href)){eventName="kolisnyk_telegram_click";category="social"}
  else if(/(?:instagram\.com\/kolisnyk_academy|ig\.me\/m\/kolisnyk_academy)/.test(href)){eventName="kolisnyk_instagram_click";category="social"}
  else if(/tiktok\.com\/@kolisnyk_academy/.test(href)){eventName="kolisnyk_tiktok_click";category="social"}
  logEvent(eventName,category,target,{control_type:control.tagName==="A"?"link":"button",element_id:control.id||"",text:control.getAttribute("aria-label")||control.textContent,href:control.href||""});
});
window.addEventListener("load",()=>logEvent("page_view","navigation",document.title));
rulesAgree.addEventListener("change",()=>updateLobbyAvailability());

/* Прихований вхід в адмінку: 6 кліків по номеру версії або Ctrl+Shift+K.
   Це лише приховує точку входу. Реальний захист має бути серверним. */
let knockTimes=[];
versionKnock.addEventListener("click",()=>{
  const now=Date.now();knockTimes=knockTimes.filter(t=>now-t<3500);knockTimes.push(now);
  if(knockTimes.length>=6){knockTimes=[];showView("admin")}
});
document.addEventListener("keydown",e=>{
  if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==="k"){e.preventDefault();if(!activeExamStage())showView("admin")}
});

async function adminAuth(){
  const box=adminStatus;
  if(!CONFIG.SHEETS_ENDPOINT){
    box.className="status err show";
    box.textContent="Безпечна адмінка вимкнена, доки не підключено Google Apps Script. Це навмисно: пароль адміністратора не має зберігатися в HTML.";
    return
  }
  try{
    const res=await api({action:"adminAuth",password:adminPassword.value});
    app.adminToken=res.token;
    adminLoginCard.classList.add("hide");adminPanel.classList.remove("hide");
    await loadAdmin()
  }catch(e){box.className="status err show";box.textContent=e.message}
}
adminLoginBtn.addEventListener("click",adminAuth);

async function loadAdmin(){
  if(!app.adminToken)return;
  const res=await api({action:"adminList",token:app.adminToken});
  const s=res.settings;
  adminDeadline.value=(s.deadline||CONFIG.DEFAULT_DEADLINE).slice(0,16);
  adminTestStart.value=(s.testStart||CONFIG.DEFAULT_TEST_START).slice(0,16);
  adminRegOpen.value=s.registrationOpen===false?"no":"yes";
  const social=s.socials||{math:{}};
  mathTelegram.value=social.math?.telegram||"";
  mathInstagram.value=social.math?.instagram||"";
  mathTiktok.value=social.math?.tiktok||"";
  participantsBody.innerHTML=(res.participants||[]).map((p,i)=>`<tr><td>${i+1}</td><td>${esc(p.name)}</td><td>${esc(p.phone)}</td><td>${esc(p.telegram)}</td><td>${esc(p.email)}</td><td>${esc(p.grade)}</td><td>${esc(p.city)}</td><td>${esc(p.login)}</td><td><span class="tag">${esc(p.status)}</span></td></tr>`).join("")||`<tr><td colspan="9" style="text-align:center;padding:26px;color:var(--muted)">Немає учасників</td></tr>`;
  renderSocials(s)
}
refreshAdmin.addEventListener("click",loadAdmin);
function downloadCredentials(rows){
  const csv="\ufeff"+[["Ім’я","Контакт","Логін","Пароль"],...rows.map(x=>[x.name,x.contact||x.telegram||x.email||"",x.login,x.password])].map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(";")).join("\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="test-access.csv";a.click();URL.revokeObjectURL(a.href);
}
createAccessBtn.addEventListener("click",async()=>{try{const res=await api({action:"adminCreateAccess",token:app.adminToken,name:accessName.value.trim(),contact:accessContact.value.trim()});credentialOutput.classList.remove("hide");credentialOutput.textContent="Логін: "+res.credential.login+"\nПароль: "+res.credential.password+"\nЗбережіть пароль зараз: повторно він не показується.";downloadCredentials([res.credential]);await loadAdmin()}catch(e){alert(e.message)}});
importMainBtn.addEventListener("click",async()=>{try{const res=await api({action:"adminImportSource",token:app.adminToken});credentialOutput.classList.remove("hide");credentialOutput.textContent=res.credentials.length?"Створено доступів: "+res.credentials.length+". CSV завантажено.":"Нових учасників для імпорту немає.";if(res.credentials.length)downloadCredentials(res.credentials);await loadAdmin()}catch(e){alert(e.message)}});

saveAdminSettings.addEventListener("click",async()=>{
  try{
    const settings={
      deadline:adminDeadline.value,
      testStart:adminTestStart.value,
      registrationOpen:adminRegOpen.value==="yes",
      socials:{math:{telegram:mathTelegram.value.trim(),instagram:mathInstagram.value.trim(),tiktok:mathTiktok.value.trim()}}
    };
    await api({action:"adminSaveSettings",token:app.adminToken,settings});
    alert("Збережено.");await loadAdmin()
  }catch(e){alert(e.message)}
});
exportAdminCsv.addEventListener("click",async()=>{
  try{
    const res=await api({action:"adminList",token:app.adminToken});
    const rows=[["ПІБ","Телефон","Telegram","Email","Клас","Місто","Логін","Статус"]];
    (res.participants||[]).forEach(p=>rows.push([p.name,p.phone,p.telegram,p.email,p.grade,p.city,p.login,p.status]));
    const csv="\ufeff"+rows.map(r=>r.map(v=>`"${String(v??"").replace(/"/g,'""')}"`).join(";")).join("\n");
    const blob=new Blob([csv],{type:"text/csv;charset=utf-8"}),a=document.createElement("a");
    a.href=URL.createObjectURL(blob);a.download="probne_nmt_registrations.csv";a.click();URL.revokeObjectURL(a.href)
  }catch(e){alert(e.message)}
});

window.addEventListener("beforeunload",e=>{if(activeExamStage()){e.preventDefault();e.returnValue=""}});
window.addEventListener("popstate",()=>{if(activeExamStage()){history.pushState({examGuard:true},"",location.href);alert("Під час активного тестування вихід заблоковано. Спочатку завершіть етап.")}});
function restorePersistedSession(){
  if(!persistedSession?.user||![1,2,3].includes(app.stage))return;
  if(!app.user.fourthSubject){openSubjectChoice();return}
  paintFourthSubject();
  reopenEmergencyStage1IfNeeded();
  if(app.stage===3&&!app.stage2RulesAccepted){app.stage=2;app.stage2StartsAt=EXAM_SCHEDULE.secondStart}
  lobbyName.textContent=app.user.name||app.user.login||"Учасник";
  syncExamMode();armExamGuard();showView("exam");updateSubjects();
  if(app.stage===2){startBreak()}else{renderQuestion();startStageTimer()}
  warningToast.textContent="Сеанс і всі збережені відповіді відновлено.";warningToast.classList.add("show");setTimeout(()=>warningToast.classList.remove("show"),5000);
}
updateTestControls();
restorePersistedSession();
window.addEventListener("online",()=>{warningToast.textContent="Інтернет відновлено. Перевіряємо чергу результатів…";warningToast.classList.add("show");flushPendingResults(Boolean(resultModal.classList.contains("show"))).finally(()=>setTimeout(()=>warningToast.classList.remove("show"),4500))});
window.addEventListener("offline",()=>{warningToast.textContent="Немає інтернету. Збережені відповіді залишаються на цьому пристрої.";warningToast.classList.add("show")});
window.addEventListener("pagehide",()=>{if(activeExamStage())saveExamSession()});document.addEventListener("visibilitychange",()=>{if(document.hidden&&activeExamStage())saveExamSession();if(!document.hidden)applyPublicPhase()});
window.addEventListener('focus',()=>applyPublicPhase());
if(pendingResults().length&&!publicEndReached()){app.stage=4;syncExamMode();showResultLoading();resultModal.classList.add("show");flushPendingResults(true)}
else if(pendingResults().length){flushPendingResults(false)}

/* Публічні налаштування із Google Sheets */
(async()=>{
  if(CONFIG.SHEETS_ENDPOINT){
    try{
      const res=await api({action:"publicConfig"});
      if(res.settings){
        const current=getLocalSettings();
        const safeSettings={...current,socials:res.settings.socials||current.socials};
        saveLocalSettings(safeSettings);renderSocials(safeSettings)
      }
    }catch(e){}
  }
})();


function paintFourthSubject(){
  document.querySelectorAll('[data-fourth-label]').forEach(el=>el.textContent=LABELS[app.user?.fourthSubject]||"Не обрано");
  changeSubjectBtn.hidden=Boolean(app.user?.startedAt)||activeExamStage();
}
function paintSubjectSelection(){
  const value=document.querySelector('input[name="fourthSubject"]:checked')?.value;
  continueSubjectBtn.disabled=!value;
  const label=value?LABELS[value]:"Оберіть четвертий предмет";
  fourthRow.classList.toggle("chosen",Boolean(value));fourthTick.hidden=!value;
  document.getElementById('summaryFourth').textContent=label;
  document.getElementById('summaryStage2').textContent=(value?LABELS[value].toLowerCase():"обраний предмет");
}
async function openSubjectChoice(){
  showView("subjectChoice");
  try{const state=await api({action:"getFourthSubject",login:app.user.login,token:app.user.token});Object.assign(app.user,{fourthSubject:state.fourthSubject||null,startedAt:state.startedAt||null});saveExamSession()}catch(error){document.getElementById('choiceStatus').textContent=error.message}
  document.querySelectorAll('input[name="fourthSubject"]').forEach(el=>{el.checked=el.value===app.user?.fourthSubject;el.disabled=Boolean(app.user?.startedAt)});
  paintSubjectSelection();
}
async function lockSubjectChoice(){
  if(!["biology","english"].includes(app.user?.fourthSubject)){openSubjectChoice();return false}
  try{const state=await api({action:"lockFourthSubject",login:app.user.login,token:app.user.token,fourth_subject:app.user.fourthSubject});Object.assign(app.user,{fourthSubject:state.fourthSubject,startedAt:state.startedAt});saveExamSession();paintFourthSubject();return true}catch(error){alert(error.message);return false}
}
document.querySelectorAll('input[name="fourthSubject"]').forEach(el=>el.addEventListener('change',paintSubjectSelection));
subjectForm.addEventListener('submit',async event=>{
  event.preventDefault();const value=document.querySelector('input[name="fourthSubject"]:checked')?.value;if(!value)return;
  continueSubjectBtn.disabled=true;
  try{
    const state=await api({action:activeExamStage()?"lockFourthSubject":"setFourthSubject",login:app.user.login,token:app.user.token,fourth_subject:value});
    Object.assign(app.user,{fourthSubject:state.fourthSubject,startedAt:state.startedAt||null});saveExamSession();paintFourthSubject();rulesAgree.checked=false;
    if(activeExamStage()){syncExamMode();showView("exam");updateSubjects();if(app.stage===2)startBreak();else{renderQuestion();startStageTimer()}}
    else showView("lobby");
  }catch(error){document.getElementById('choiceStatus').textContent=error.message}finally{paintSubjectSelection()}
});
changeSubjectBtn.addEventListener('click',openSubjectChoice);
