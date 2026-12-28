// Observe answers independently of competition history. Retain the latest
// 1,000 answers per learner on this device.
function createQuizAssessment({readLearning,writeLearning,clearLearning},
    {now,maxAttemptsPerPlayer=1000}) {
  const text = v => typeof v === 'string' && v.length > 0;
  const answer = v => typeof v === 'string' || Number.isFinite(v);
  const key = r => JSON.stringify([r.matchId,r.playerId,r.questionNumber]);
  function valid(r) {
    return r && [r.matchId,r.playerId,r.name,r.mode,r.topic,r.subtype,r.learningObjective,r.prompt].every(text)
      && ['EASY','MEDIUM','HARD'].includes(r.difficulty)
      && ['input','mcq'].includes(r.answerFormat)
      && Number.isSafeInteger(r.questionNumber) && r.questionNumber > 0
      && answer(r.chosen) && answer(r.correct) && r.isCorrect === (r.chosen === r.correct)
      && Number.isFinite(r.seconds) && r.seconds >= 0 && typeof r.hintShown === 'boolean'
      && Number.isFinite(Date.parse(r.answeredAt))
      && (r.misconception === undefined || text(r.misconception))
      && (r.source === undefined || r.source === 'practice');
  }
  function list() {
    const raw=readLearning();
    if(raw==null) return [];
    const doc=JSON.parse(raw);
    if(doc?.version!==1 || !Array.isArray(doc.attempts) || !doc.attempts.every(valid)
        || new Set(doc.attempts.map(key)).size!==doc.attempts.length) {
      throw new TypeError('Invalid learning journal');
    }
    return doc.attempts;
  }
  function record({matchId,playerId,name,mode,questionNumber,meta,prompt,chosen,correct,isCorrect,seconds,hintShown,source}) {
    if(!meta?.topic) return false;
    const row={matchId,playerId,name,mode,questionNumber,topic:meta.topic,subtype:meta.subtype,
      difficulty:meta.difficulty,learningObjective:meta.learningObjective,answerFormat:meta.answerFormat,
      prompt,chosen,correct,isCorrect,seconds,hintShown,answeredAt:now().toISOString()};
    if(source!==undefined) row.source=source;
    const misconception=!isCorrect && meta.distractors?.find(d=>d.answer===chosen)?.misconception;
    if(text(misconception)) row.misconception=misconception;
    if(!valid(row)) throw new TypeError('Invalid learning attempt');
    const rows=list();
    // An older save may replay a slot. Count the first retained observation.
    if(rows.some(r=>key(r)===key(row))) return false;
    rows.push(row);
    let count=rows.filter(r=>r.playerId===playerId).length;
    const retained=rows.filter(r=>{
      if(r.playerId!==playerId || count<=maxAttemptsPerPlayer) return true;
      count--;
      return false;
    });
    writeLearning(JSON.stringify({version:1,attempts:retained}));
    return true;
  }
  function summary() {
    const players=new Map();
    const rows=list();
    for(const r of rows) {
      if(!players.has(r.playerId)) players.set(r.playerId,{playerId:r.playerId,name:r.name,skills:new Map()});
      const player=players.get(r.playerId);
      player.name=r.name;
      const skillKey=JSON.stringify([r.topic,r.subtype,r.difficulty]);
      if(!player.skills.has(skillKey)) player.skills.set(skillKey,{
        topic:r.topic,subtype:r.subtype,difficulty:r.difficulty,learningObjective:r.learningObjective,
        attempts:0,practiceAttempts:0,correct:0,totalSeconds:0,hintsShown:0,hintedCorrect:0,unhintedCorrect:0,misconceptions:Object.create(null)});
      const skill=player.skills.get(skillKey);
      skill.attempts++;
      skill.practiceAttempts+=Number(r.source==='practice');
      skill.correct+=Number(r.isCorrect);
      skill.totalSeconds+=r.seconds;
      skill.hintsShown+=Number(r.hintShown);
      skill.hintedCorrect+=Number(r.hintShown && r.isCorrect);
      skill.unhintedCorrect+=Number(!r.hintShown && r.isCorrect);
      skill.lastAnsweredAt=r.answeredAt;
      if(r.misconception) skill.misconceptions[r.misconception]=(skill.misconceptions[r.misconception]||0)+1;
    }
    return Array.from(players.values(),p=>{
      const mastery=new Map(practiceMastery(rows,p.playerId).map(item=>[JSON.stringify([item.topic,item.subtype,item.difficulty]),item]));
      return {playerId:p.playerId,name:p.name,skills:Array.from(p.skills,([key,s])=>({
        ...s,accuracy:s.correct/s.attempts,averageSeconds:s.totalSeconds/s.attempts,mastery:mastery.get(key)
      }))};
    });
  }
  return {list,record,summary,clear:clearLearning};
}
