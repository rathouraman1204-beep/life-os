import {Flag,Plus} from 'lucide-react'
import {niceDay,type Entry} from './data'
import {Empty,Progress,type Context} from './ui'
import type {Draft} from './Editor'

export default function Roadmap({records,edit}:Context&{edit:(draft:Draft)=>void}){
 const milestones=records.filter(r=>r.type==='milestone').sort((a,b)=>a.date.localeCompare(b.date))
 const goals=records.filter(r=>r.type==='goal').sort((a,b)=>a.date.localeCompare(b.date))
 function item(entry:Entry){
   const isGoal=entry.type==='goal'
   const related=records.find(r=>r.id===entry.ref)
   return <li key={entry.id}><Flag size={15}/><div><small>{niceDay(entry.date,{month:'short',day:'numeric',year:'numeric'})}{entry.category?' · '+entry.category:related?' · '+related.name:''}</small><button className="record-title plain" onClick={()=>edit({type:entry.type,entry})}>{entry.name}</button>{isGoal?<Progress value={entry.amount??0} label={entry.name}/>:<small>{entry.status??'Planned'}</small>}</div></li>
 }
 return <div className="panel roadmap"><div className="card-head"><div><h2>Life roadmap</h2><p>Goals and milestones ordered by target date</p></div><button className="secondary" onClick={()=>edit({type:'milestone'})} disabled={!goals.length}><Plus size={16}/> Add milestone</button></div>
 {goals.length?<ol>{[...goals,...milestones].sort((a,b)=>a.date.localeCompare(b.date)).map(item)}</ol>:<Empty>Add a goal to begin your roadmap.</Empty>}</div>
}
