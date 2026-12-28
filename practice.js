// Revision looks at the latest five observations per skill, in journal order.
// A recent error is a reason to revisit a skill, not a mastery diagnosis.
const PRACTICE_TOPICS = ['MULT','ADD','SUB','DIV','MISSING','DECIMAL','PERCENT','RATIO','ALGEBRA','INTEGER_ORDER','FRAC','MONEY'];
const PRACTICE_LEVELS = ['EASY','MEDIUM','HARD'];

function planPracticeRevision(rows, playerId) {
  const skills = new Map();
  for (const row of rows) {
    if (row.playerId !== playerId || !PRACTICE_TOPICS.includes(row.topic) ||
        !PRACTICE_LEVELS.includes(row.difficulty)) continue;
    const key = JSON.stringify([row.topic,row.subtype,row.difficulty]);
    if (!skills.has(key)) skills.set(key,{topic:row.topic,subtype:row.subtype,difficulty:row.difficulty,recent:[]});
    const skill=skills.get(key);
    skill.recent.push(row.isCorrect);
    if (skill.recent.length > 5) skill.recent.shift();
  }
  return [...skills.values()].map(s=>({...s,misses:s.recent.filter(ok=>!ok).length}))
    .filter(s=>s.misses>0)
    .sort((a,b)=>b.misses/b.recent.length-a.misses/a.recent.length || b.misses-a.misses);
}

// Older journal subtypes can disappear. Bound the search and return an honest
// actual skill if its original generator no longer supplies the requested one.
function drawPracticeQuestion(target, generate) {
  let question;
  for (let i=0;i<40;i++) {
    question=generate(target);
    const m=question.meta;
    if (m?.topic===target.topic && m.difficulty===target.difficulty &&
        (!target.subtype || m.subtype===target.subtype)) return {question,matched:true};
  }
  return {question,matched:false};
}

function createPracticeController({document,roster,readAttempts,record,generate,format,escapeHtml,renderVisual,now,newId}) {
  const get=id=>document.getElementById(id);
  const show=(id,visible)=>get(id).classList.toggle('hidden',!visible);
  let session=null;
  let current=null;

  function open() {
    session=null; current=null;
    const picker=get('practiceLearner');
    picker.innerHTML='';
    for (const learner of roster) {
      const option=document.createElement('option');
      option.value=learner.id;
      option.textContent=learner.name;
      picker.appendChild(option);
    }
    get('practiceStatus').textContent='Choose a learner and a topic, or revise recent errors.';
    show('setup',false); show('practice',true); show('practiceSetup',true); show('practiceQuestionArea',false);
  }

  function exit() {
    session=null; current=null;
    show('practice',false); show('setup',true);
  }

  function start() {
    if (session) return;
    const learner=roster.find(p=>p.id===get('practiceLearner').value);
    const topic=get('practiceTopic').value;
    const level=get('practiceLevel').value;
    if (!learner || (topic!=='REVISION'&&!PRACTICE_TOPICS.includes(topic))) return;
    const rows=topic==='REVISION'?readAttempts():[];
    let targets=topic==='REVISION'&&rows?planPracticeRevision(rows,learner.id):[];
    const noRevision=topic==='REVISION'&&!targets.length;
    if (!targets.length) {
      const fallback=noRevision?'MULT':topic;
      const difficulty=['FRAC','MONEY'].includes(fallback)
        ? (PRACTICE_LEVELS.includes(level)?level:'EASY')
        : ['MULT','ADD','SUB','DIV','MISSING'].includes(fallback)?'EASY':'MEDIUM';
      targets=[{topic:fallback,difficulty}];
    }
    session={learner,targets,noRevision,unavailable:rows===null,id:newId(),answered:0,correct:0};
    show('practiceSetup',false); show('practiceQuestionArea',true);
    next();
  }

  function next() {
    if (!session || (current&&!current.answered)) return;
    if (session.answered===10) {
      get('practiceStatus').textContent=`Practice complete: ${session.correct}/10 correct.`;
      current=null; session=null;
      show('practiceQuestionArea',false); show('practiceSetup',true);
      return;
    }
    const target=session.targets[session.answered%session.targets.length];
    const {question:q,matched}=drawPracticeQuestion(target,generate);
    const visual=renderVisual(q);
    const slot={q,started:now(),answered:false,hintShown:Boolean(visual)};
    current=slot;
    get('practiceStatus').textContent=`Question ${session.answered+1}/10`;
    get('practiceObjective').textContent=q.meta.learningObjective + ' · ' + q.meta.difficulty +
      (session.unavailable?' · Learning records unavailable; practising multiplication.':session.noRevision?' · No recent errors recorded; practising multiplication.':!matched?' · Related skill (requested skill unavailable).':'');
    get('practicePrompt').innerHTML=format(q.questionText??`${q.a} ${q.operator} ${q.b} = ?`);
    get('practiceVisual').innerHTML=visual;
    get('practiceChoices').innerHTML='';
    get('practiceFeedback').innerHTML='';
    get('practicePad').value='';
    show('practiceNext',false);
    show('practiceInputArea',q.type==='input');
    show('practiceChoices',q.type==='mcq');
    if (q.type==='mcq') {
      for (const value of q.options) {
        const button=document.createElement('button');
        button.type='button';
        button.innerHTML=format(value);
        button.onclick=()=>answer(slot,value);
        get('practiceChoices').appendChild(button);
      }
    } else {
      const input=get('practiceInput');
      input.value=''; input.disabled=false; get('practiceSubmit').disabled=false;
      const submit=()=>{
        const raw=input.value.trim(), value=Number(raw);
        if (raw&&Number.isFinite(value)) answer(slot,value);
      };
      get('practiceSubmit').onclick=submit;
      input.onkeydown=e=>{if(e.key==='Enter') {e.preventDefault();submit();}};
      input.focus();
    }
  }

  function answer(slot,value) {
    if (!session || current!==slot || slot.answered) return;
    slot.answered=true;
    const q=slot.q, ok=value===q.correct;
    session.answered++;
    session.correct+=Number(ok);
    record({matchId:session.id,playerId:session.learner.id,name:session.learner.name,
      mode:q.meta.topic,questionNumber:session.answered,meta:q.meta,source:'practice',
      prompt:q.questionText??`${q.a} ${q.operator} ${q.b}`,chosen:value,correct:q.correct,isCorrect:ok,
      seconds:Math.max(0,(now()-slot.started)/1000),hintShown:slot.hintShown});
    get('practiceChoices').querySelectorAll('button').forEach(b=>b.disabled=true);
    get('practiceInput').disabled=true; get('practiceSubmit').disabled=true;
    const solution=q.solution || (q.solutionSteps?.length
      ? '<ol>'+q.solutionSteps.map(s=>'<li>'+escapeHtml(s)+'</li>').join('')+'</ol>':'');
    get('practiceFeedback').innerHTML=(ok?'Correct!':'Keep practising. Correct answer: '+format(q.correct))+solution;
    show('practiceNext',true);
    get('practiceNext').focus();
  }

  for (const [id,handler] of [['practiceBtn',open],['practiceExit',exit],['practiceStart',start],['practiceNext',next]])
    get(id).addEventListener('click',handler);
  return {currentQuestion:()=>current?.q};
}
