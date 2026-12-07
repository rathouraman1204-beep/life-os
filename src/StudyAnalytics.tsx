import {niceDay,shiftDay} from './data'
import {duration,Empty,Progress,type Context} from './ui'

export default function StudyAnalytics({records,day,profile}:Context){
 const sessions=records.filter(r=>r.type==='session'&&r.date<=day)
 const byDate=new Map<string,number>()
 for(const session of sessions)byDate.set(session.date,(byDate.get(session.date)??0)+(session.amount??0))
 const dates=Array.from({length:28},(_,i)=>shiftDay(day,i-27))
 const week=dates.slice(-7).reduce((sum,date)=>sum+(byDate.get(date)??0),0)
 const month=[...byDate].filter(([date])=>date.startsWith(day.slice(0,7))).reduce((sum,[,value])=>sum+value,0)
 const subjects=new Map<string,number>()
 for(const session of sessions.filter(r=>r.date>=dates[0])){
   const label=records.find(r=>r.id===session.ref)?.name??'Unassigned'
   subjects.set(label,(subjects.get(label)??0)+(session.amount??0))
 }
 const target=profile.study*60
 return <div className="dashboard-grid study-analytics">
 <section className="panel"><div className="card-head"><div><h2>Study consistency</h2><p>Last 28 days · {duration(week)} in the last 7 days · {duration(month)} this month</p></div></div>
 <div className="heatmap">{dates.map(date=>{
   const time=byDate.get(date)??0
   const strength=time?Math.max(18,Math.min(90,Math.round(time/target*90))):0
   const label=niceDay(date)+': '+duration(time)
   return <span key={date} title={label} aria-label={label} role="img" style={{background:'color-mix(in srgb, var(--purple) '+strength+'%, var(--raised))'}}/>
 })}</div><p className="muted study-caption">Today · {duration(byDate.get(day)??0)} of {duration(target)} planned</p><Progress value={(byDate.get(day)??0)/target*100} label="Today's study target"/></section>
 <section className="panel"><div className="card-head"><div><h2>Time by subject</h2><p>Last 28 days</p></div></div>{subjects.size?[...subjects].sort((a,b)=>b[1]-a[1]).map(([subject,total])=><div key={subject} className="agenda-row"><strong>{subject}</strong><time>{duration(total)}</time></div>):<Empty>Log a study session to see your activity.</Empty>}</section>
 </div>
}
