import {useState} from 'react'
import {useSearchParams} from 'react-router-dom'
import {ChevronLeft,ChevronRight,Plus,Printer,Trash2} from 'lucide-react'
import {db,formatMoney,ledger,niceDay,overlaps,removeEntry,saveEntry,shiftDay,type Entry} from './data'
import {duration,Empty,Heading,Modal,type Context} from './ui'
import {recurringRows,savingsPlan} from './insights'
import type {Draft} from './Editor'

export function Calendar({day,records,edit,path}:Context&{edit:(draft:Draft)=>void;path:string}){
 const [selected,setSelected]=useState(day)
 const [view,setView]=useState<'Month'|'Week'|'Day'>(path==='/calendar'?'Month':'Day')
 const [params]=useSearchParams()
 const [kind,setKind]=useState<'task'|'journal'>(params.get('show')==='journal'?'journal':'task')
 const [error,setError]=useState('')
 const [deleting,setDeleting]=useState<Entry>()
 const first=selected.slice(0,7)+'-01'
 const weekStart=(d:string)=>(new Date(d+'T00:00:00Z').getUTCDay()+6)%7
 const start=view==='Month'?shiftDay(first,-weekStart(first)):view==='Week'?shiftDay(selected,-weekStart(selected)):selected
 function move(offset:number){
   if(view!=='Month'){setSelected(shiftDay(selected,offset*(view==='Week'?7:1)));return}
   const month=new Date(first)
   month.setUTCMonth(month.getUTCMonth()+offset)
   setSelected(month.toISOString().slice(0,10))
 }
 const projected=kind==='task'?recurringRows(records,'task',shiftDay(start,-1),shiftDay(start,view==='Month'?41:view==='Week'?6:0)):[]
 const list=[...records,...projected]
 const selectedRows=list.filter(r=>r.type===kind&&(r.date===selected||kind==='task'&&r.time&&r.end&&r.end<r.time&&shiftDay(r.date,1)===selected)).sort((a,b)=>(a.time??'').localeCompare(b.time??''))
 async function moveTask(id:string,date:string){
   try{
     const row=await db.entries.get(id)
     if(row?.type==='task'){
       if(row.series)throw Error('Edit recurring occurrences on their scheduled date.')
       if(records.some(other=>other.id!==row.id&&other.type==='task'&&overlaps(other,{...row,date})))throw Error('This would overlap an existing time block. Use Edit to review the conflict.')
       await saveEntry({...row,date})
     }
     setError('')
   }catch(err){setError((err as Error).message)}
 }
 return <><Heading title={path==='/calendar'?'Calendar':'Daily Planner'} detail="See what’s scheduled and make room for your priorities." actions={<button className="primary" onClick={()=>edit({type:kind,date:selected})}><Plus size={16}/> Add {kind==='task'?'task':'entry'}</button>}/>
 <section className="panel"><div className="card-head calendar-controls"><div className="actions"><button className="icon-btn" aria-label="Previous period" onClick={()=>move(-1)}><ChevronLeft size={19}/></button><h2>{niceDay(selected,view==='Day'?{weekday:'short',month:'long',day:'numeric'}:{month:'long',year:'numeric'})}</h2><button className="icon-btn" aria-label="Next period" onClick={()=>move(1)}><ChevronRight size={19}/></button></div><div className="actions"><button className="secondary" onClick={()=>setSelected(day)}>Today</button><select aria-label="Calendar period" value={view} onChange={e=>setView(e.target.value as typeof view)}><option>Day</option><option>Week</option><option>Month</option></select><select aria-label="Show records" value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="task">Tasks</option><option value="journal">Journal</option></select></div></div>
 {error&&<p className="form-error" role="alert">{error}</p>}
 {view!=='Day'&&<div className="calendar-grid">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><span className="weekday" key={d}>{d}</span>)}{Array.from({length:view==='Month'?42:7},(_,i)=>{
   const date=shiftDay(start,i)
   const count=list.filter(r=>r.type===kind&&(r.date===date||kind==='task'&&r.time&&r.end&&r.end<r.time&&shiftDay(r.date,1)===date)).length
   return <button key={date} className={(date===selected?'selected ':'')+(date.slice(0,7)!==first.slice(0,7)?'muted':'')} aria-label={niceDay(date)+', '+count+' entries'} onClick={()=>setSelected(date)} onDragOver={e=>{if(kind==='task')e.preventDefault()}} onDrop={e=>{e.preventDefault();void moveTask(e.dataTransfer.getData('text/plain'),date)}}><span>{Number(date.slice(8))}</span>{count>0&&<small>{count}</small>}</button>
 })}</div>}
 <div className="calendar-agenda"><h2>{niceDay(selected,{weekday:'long',month:'long',day:'numeric'})}</h2>{selectedRows.length?selectedRows.map(r=>{
   const future=projected.includes(r)
   return <div className="agenda-row" key={r.id+r.date} draggable={kind==='task'&&!future} onDragStart={e=>e.dataTransfer.setData('text/plain',r.id)}>{r.type==='task'&&<input type="checkbox" aria-label={'Complete '+r.name} checked={r.status==='Done'} onChange={async e=>{
     const status=e.target.checked?'Done':'Open'
     try{
       if(future)await saveEntry({...r,id:crypto.randomUUID(),series:r.id,repeat:undefined,status})
       else await db.entries.update(r.id,{status})
     }catch(err){setError((err as Error).message)}
   }}/>}<div><strong>{r.name}</strong><small>{r.time&&r.end?r.time+'–'+r.end+(r.end<r.time?' (+1 day)':''):r.category||'Anytime'}{r.priority?' · '+r.priority:''}{r.repeat||r.series?' · Recurring':''}</small></div><button className="secondary" onClick={()=>edit({type:r.type,entry:r,occurrence:future})}>Edit</button>{!future&&<button className="icon-btn" aria-label={'Delete '+r.name} onClick={()=>{setError('');setDeleting(r)}}><Trash2 size={15}/></button>}</div>
 }):<Empty>No {kind==='task'?'tasks':'entries'} for this date.</Empty>}</div>
 </section>{deleting&&<Modal title={'Delete '+deleting.name+'?'} close={()=>setDeleting(undefined)}><div className="stack">{error&&<p className="form-error" role="alert">{error}</p>}<p>This record will be removed from this browser.</p><div className="actions"><button className="secondary" onClick={()=>setDeleting(undefined)}>Cancel</button><button className="danger" onClick={async()=>{try{await removeEntry(deleting.id);setDeleting(undefined)}catch(err){setError((err as Error).message)}}}>Delete record</button></div></div></Modal>}</>
}

export function Review({day,records,profile,path,edit}:Context&{path:string;edit:(draft:Draft)=>void}){
 const monthly=path==='/monthly'
 const [anchor,setAnchor]=useState(day)
 const weekday=(new Date(anchor+'T00:00:00Z').getUTCDay()+6)%7
 const start=monthly?anchor.slice(0,7)+'-01':shiftDay(anchor,-weekday)
 const end=monthly?new Date(Date.UTC(Number(start.slice(0,4)),Number(start.slice(5,7)),0)).toISOString().slice(0,10):shiftDay(start,6)
 const previousStart=monthly?shiftDay(start,-1).slice(0,7)+'-01':shiftDay(start,-7)
 const current=records.filter(r=>r.date>=start&&r.date<=end)
 const previous=records.filter(r=>r.date>=previousStart&&r.date<start)
 const money=(value:number)=>formatMoney(value,profile.currency)
 function summary(rows:Entry[]){
   const finance=ledger(rows)
   const sessions=rows.filter(r=>r.type==='session')
   return {finance,study:sessions.reduce((sum,r)=>sum+(r.amount??0),0),subjects:new Set(sessions.flatMap(r=>r.ref?[r.ref]:[])).size,habits:rows.filter(r=>r.type==='check'&&r.status==='Done').length,goals:rows.filter(r=>r.type==='goal'&&r.amount===100).length}
 }
 const totals=summary(current),before=summary(previous)
 const stats=[['Income',money(totals.finance.income),money(before.finance.income)],['Expenses',money(totals.finance.expenses),money(before.finance.expenses)],['Net cash flow',money(totals.finance.net),money(before.finance.net)],['Study time',duration(totals.study),duration(before.study)],['Subjects studied',totals.subjects,before.subjects],['Habit check-ins',totals.habits,before.habits],['Goals at 100% due this period',totals.goals,before.goals]]
 const unfinished=records.filter(r=>r.type==='task'&&r.date<=end&&r.status!=='Done')
 const savings=records.filter(r=>r.type==='savings')
 const upcoming=records.filter(r=>r.type==='task'&&r.date>end&&r.date<=shiftDay(end,7))
 return <><Heading title={monthly?'Monthly Review':'Weekly Review'} detail={niceDay(start)+' – '+niceDay(end)} actions={<><input type="date" aria-label="Review date" value={anchor} onChange={e=>{if(e.target.value)setAnchor(e.target.value)}}/><button className="secondary" onClick={()=>window.print()}><Printer size={16}/> Print review</button></>}/>
 <div className="metrics">{stats.map(([label,value,past])=><div className="panel metric" key={label}><div className="metric-label">{label}</div><strong>{value}</strong>{previous.length>0&&<small>Previous period · {past}</small>}</div>)}</div>
 <div className="dashboard-grid"><section className="panel"><div className="card-head"><div><h2>Savings goals</h2><p>Contributions recorded in this period</p></div></div>{savings.length?savings.map(goal=>{
   const progress=savingsPlan(goal,records,day)
   const contributions=current.filter(r=>r.type==='contribution'&&r.ref===goal.id).reduce((sum,r)=>sum+(r.amount??0),0)
   return <div className="agenda-row" key={goal.id}><div><strong>{goal.name}</strong><small>{money(progress.saved)} / {money(goal.target??0)} saved overall</small></div><time>{money(contributions)} this period</time></div>
 }):<Empty>No savings goals yet.</Empty>}</section>{[['Unfinished priorities',unfinished],['Upcoming priorities',upcoming],['Reflections',current.filter(r=>r.type==='journal')]] .map(([label,rows])=><section className="panel" key={String(label)}><div className="card-head"><h2>{String(label)}</h2>{label==='Reflections'&&<button className="secondary" onClick={()=>edit({type:'journal',date:anchor})}>Add reflection</button>}</div>{(rows as Entry[]).length?(rows as Entry[]).map(r=><div className="agenda-row" key={r.id}><strong>{r.name}</strong><time>{niceDay(r.date)}</time></div>):<Empty>No records for this section.</Empty>}</section>)}</div></>
}
