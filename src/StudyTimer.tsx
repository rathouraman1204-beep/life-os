import {useState,useEffect} from 'react'
import {Pause,Play,Square,Timer as TimerIcon,Plus} from 'lucide-react'
import {db,elapsed,initialTimer,saveEntry,type Timer} from './data'
import {Heading,type Context} from './ui'
import type {Draft} from './Editor'

export default function StudyTimer({profile,records,day,edit}:Context&{edit:(draft:Draft)=>void}){
  const timer=profile.timer??initialTimer
  const [now,setNow]=useState(Date.now)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const running=timer.started!==null
  const active=running||timer.elapsed>0
  const seconds=Math.floor(elapsed(timer,now)/1000)
  const goalSeconds=(timer.phase==='Focus'?timer.length:timer.breakLength)*60
  const shown=timer.mode==='Pomodoro'?Math.max(0,goalSeconds-seconds):seconds
  useEffect(()=>{
    if(!running)return
    const interval=setInterval(()=>setNow(Date.now()),250)
    return ()=>clearInterval(interval)
  },[running])
  async function update(patch:Partial<Timer>,save=false){
    setBusy(true)
    setError('')
    try{
      await db.transaction('rw',[db.preferences,db.entries],async()=>{
        const current=(await db.preferences.get('profile'))??profile
        const state=current.timer??initialTimer
        if(save&&timer.phase==='Focus'){
          const actual=Math.floor(elapsed(state)/1000)
          const amount=state.mode==='Pomodoro'?Math.min(actual,state.length*60):actual
          if(amount>0){
            const topic=records.find(r=>r.id===state.topic)
            await saveEntry({id:crypto.randomUUID(),type:'session',name:topic?.name||'Focus session',date:day,amount,ref:state.subject||undefined,notes:state.notes})
          }
        }
        await db.preferences.put({...current,timer:{...state,...patch}})
      })
      setNow(Date.now())
    }catch(err){setError((err as Error).message)}finally{setBusy(false)}
  }
  return <><Heading title="Study Timer" detail="Run a focus session and keep a record of your study time." actions={<button className="secondary" onClick={()=>edit({type:'session'})}><Plus size={16}/> Log session</button>}/><div className="panel timer-panel">
    <div className="timer-badge"><TimerIcon size={17}/> {timer.phase} session</div>
    <div className="timer-digits" aria-label={shown+' seconds'}>{[Math.floor(shown/3600),Math.floor(shown/60)%60,shown%60].map(value=>String(value).padStart(2,'0')).join(':')}</div>
    <div className="actions timer-controls">
      <button className="primary" disabled={busy||timer.mode==='Pomodoro'&&shown===0} onClick={()=>void update(running?{started:null,elapsed:elapsed(timer)}:{started:Date.now()})}>{running?<Pause size={17}/>:<Play size={17}/>} {running?'Pause':active?'Resume':'Start'}</button>
      {active&&<button className="secondary" disabled={busy} onClick={()=>void update({started:null,elapsed:0,phase:timer.mode==='Pomodoro'?(timer.phase==='Focus'?'Break':'Focus'):'Focus'},true)}><Square size={15}/> {timer.phase==='Break'?'Finish break':'Finish and save'}</button>}
    </div>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <div className="form-grid timer-fields">
      <label>Mode<select disabled={active||busy} value={timer.mode} onChange={e=>void update({mode:e.target.value as Timer['mode'],phase:'Focus'})}><option>Stopwatch</option><option>Pomodoro</option></select></label>
      <label>Subject<select disabled={active||busy} value={timer.subject} onChange={e=>void update({subject:e.target.value,topic:''})}><option value="">Unassigned</option>{records.filter(r=>r.type==='subject').map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      {timer.mode==='Pomodoro'&&<><label>Focus minutes<input type="number" min="1" max="360" key={'f'+timer.length} defaultValue={timer.length} disabled={active} onBlur={e=>{if(e.target.validity.valid&&e.target.valueAsNumber>0)void update({length:e.target.valueAsNumber});else e.target.value=String(timer.length)}}/></label><label>Break minutes<input type="number" min="1" max="180" key={'b'+timer.breakLength} defaultValue={timer.breakLength} disabled={active} onBlur={e=>{if(e.target.validity.valid&&e.target.valueAsNumber>0)void update({breakLength:e.target.valueAsNumber});else e.target.value=String(timer.breakLength)}}/></label></>}
      <label className="wide">Topic<select disabled={active||busy||!timer.subject} value={timer.topic} onChange={e=>void update({topic:e.target.value})}><option value="">Unassigned</option>{records.filter(r=>r.type==='topic'&&r.ref===timer.subject).map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      <label className="wide">Session notes<textarea key={timer.notes} defaultValue={timer.notes} rows={2} onBlur={e=>{if(timer.notes!==e.target.value)void update({notes:e.target.value})}}/></label>
    </div>
  </div></>
}
