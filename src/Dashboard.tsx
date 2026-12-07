import {useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowDownLeft,ArrowUpRight,Wallet,BookOpen,Check,CalendarDays,Plus,SlidersHorizontal,Target,NotebookPen,Clock,Repeat2,ChevronUp,ChevronDown,Sun,ChartNoAxesCombined} from 'lucide-react'
import {Area,AreaChart,Bar,BarChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import {accountBalance,db,formatMoney,ledger,minorScale,niceDay,saveEntry,shiftDay} from './data'
import {debtStatus,habitScheduled,recurringRows,savingsPlan} from './insights'
import {duration,Empty,Modal,Progress,type Context} from './ui'

export default function Dashboard({records,profile,day,quick}:Context&{quick:()=>void}){
  const [custom,setCustom]=useState(false)
  const [error,setError]=useState('')
  const month=day.slice(0,7)
  const monthRows=records.filter(r=>r.date.startsWith(month))
  const {income,expenses,net}=ledger(monthRows)
  const balance=records.filter(r=>r.type==='account').reduce((total,r)=>total+accountBalance(r,records),0)
  const budget=monthRows.filter(r=>r.type==='budget')
  const general=budget.filter(r=>!r.category)
  const limit=(general.length?general:budget).reduce((total,r)=>total+(r.amount??0),0)
  const studyRows=records.filter(r=>r.type==='session')
  const studied=studyRows.filter(r=>r.date===day).reduce((total,r)=>total+(r.amount??0),0)
  const scheduled=recurringRows(records,'task',day,day)
  const tasks=[...records.filter(r=>r.type==='task'&&r.date===day),...scheduled].sort((a,b)=>(a.time??'').localeCompare(b.time??''))
  const habits=records.filter(r=>r.type==='habit'&&r.status!=='Archived'&&habitScheduled(r,day))
  const checked=habits.filter(h=>records.some(r=>r.type==='check'&&r.ref===h.id&&r.date===day&&r.status==='Done')).length
  const goals=records.filter(r=>r.type==='goal')
  const savings=records.filter(r=>r.type==='savings')
  const debt=records.filter(r=>r.type==='debt').map(r=>({ ...r, next:debtStatus(r,records).next })).filter(r=>r.next).sort((a,b)=>a.next!.localeCompare(b.next!))
  const money=(value:number)=>formatMoney(value,profile.currency)
  const week=Array.from({length:7},(_,i)=>{
    const date=shiftDay(day,i-6)
    return {day:niceDay(date,{weekday:'short'}),minutes:Math.round(studyRows.filter(r=>r.date===date).reduce((sum,r)=>sum+(r.amount??0),0)/60)}
  })
  const trend=Array.from({length:7},(_,i)=>{
    const date=shiftDay(day,i-6)
    const values=ledger(records.filter(r=>r.type==='transaction'&&r.date===date))
    return {day:niceDay(date),income:values.income/minorScale(profile.currency),expenses:values.expenses/minorScale(profile.currency)}
  })
  const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:profile.timezone,hour:'2-digit',hourCycle:'h23'}).format(new Date()))
  const greeting=hour<12?'Good morning':hour<17?'Good afternoon':'Good evening'
  const cards={
    Finance:<section className="panel cash-panel"><div className="card-head"><div><h2><ChartNoAxesCombined size={18}/> Cash flow</h2><p>Income and expenses over the last 7 days</p></div><Link className="icon-btn" to="/analytics" aria-label="Financial analytics"><ArrowUpRight size={17}/></Link></div><div className="chart-legend"><span>Income</span><span>Expenses</span></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={trend} margin={{left:0,right:10,top:8,bottom:0}}><defs><linearGradient id="income-gradient" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity=".3"/><stop offset="100%" stopColor="var(--accent)" stopOpacity="0"/></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 4"/><XAxis dataKey="day" axisLine={false} tickLine={false} fontSize={11} tickMargin={9}/><YAxis width={43} axisLine={false} tickLine={false} fontSize={11} tickFormatter={v=>v>=1000?v/1000+'k':String(v)}/><Tooltip formatter={value=>money(Number(value)*minorScale(profile.currency))}/><Area name="Expenses" type="monotone" dataKey="expenses" stroke="#a992ef" fill="transparent" strokeWidth={2} isAnimationActive={false}/><Area name="Income" type="monotone" dataKey="income" stroke="var(--accent)" fill="url(#income-gradient)" strokeWidth={2} isAnimationActive={false}/></AreaChart></ResponsiveContainer></div></section>,
    Study:<section className="panel"><div className="card-head"><div><h2><BookOpen size={18}/> Learning activity</h2><p>Study time over the last 7 days</p></div><Link className="icon-btn" to="/timer" aria-label="Open study timer"><ArrowUpRight size={17}/></Link></div><div className="chart-total">{duration(week.reduce((sum,r)=>sum+r.minutes,0)*60)} <small>studied</small></div><div className="chart study-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={week} margin={{top:10,left:0,right:0,bottom:0}}><CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 4"/><XAxis dataKey="day" axisLine={false} tickLine={false} fontSize={11} tickMargin={8}/><Tooltip formatter={value=>value+' min'}/><Bar name="Study time" dataKey="minutes" fill="#a992ef" maxBarSize={25} radius={[4,4,0,0]} isAnimationActive={false}/></BarChart></ResponsiveContainer></div></section>,
    Agenda:<section className="panel"><div className="card-head"><div><h2><CalendarDays size={18}/> Today's agenda</h2><p>{tasks.filter(r=>r.status==='Done').length} of {tasks.length} completed</p></div><Link className="text-link" to="/planner">View planner <ArrowUpRight size={14}/></Link></div>{tasks.length?<div className="agenda">{tasks.map(task=><div className="agenda-row" key={task.id}><button className={'tick '+(task.status==='Done'?'checked':'')} aria-label={task.status==='Done'?'Mark as open':'Complete '+task.name} onClick={async()=>{
      try{
        if(scheduled.includes(task))await saveEntry({...task,id:crypto.randomUUID(),series:task.id,repeat:undefined,status:'Done'})
        else await db.entries.update(task.id,{status:task.status==='Done'?'Open':'Done'})
        setError('')
      }catch(err){setError((err as Error).message)}
    }}>{task.status==='Done'&&<Check size={13}/>}</button><div><strong>{task.name}</strong><small>{task.category||'Task'}</small></div><time>{task.time||'Anytime'}</time></div>)}</div>:<Empty><Link to="/planner">Plan your first task</Link></Empty>}</section>,
    Habits:<section className="panel"><div className="card-head"><div><h2><Repeat2 size={18}/> Daily habits</h2><p>{checked} of {habits.length} checked in today</p></div><Link className="text-link" to="/habits">All habits <ArrowUpRight size={14}/></Link></div><Progress value={checked/habits.length*100} label="Habits completed today"/>{habits.length?<div className="agenda">{habits.slice(0,3).map(h=><div className="agenda-row" key={h.id}><span className={'tick '+(records.some(r=>r.type==='check'&&r.ref===h.id&&r.date===day&&r.status==='Done')?'checked':'')}>{records.some(r=>r.type==='check'&&r.ref===h.id&&r.date===day&&r.status==='Done')&&<Check size={13}/>}</span><strong>{h.name}</strong></div>)}</div>:<Empty><Link to="/habits">Create a habit</Link></Empty>}</section>,
    Goals:<section className="panel"><div className="card-head"><div><h2><Target size={18}/> Goals & commitments</h2><p>Milestones and upcoming payments</p></div><Link className="icon-btn" to="/goals" aria-label="Life goals"><ArrowUpRight size={17}/></Link></div>{goals.slice(0,2).map(r=><div key={r.id} className="goal-item"><strong>{r.name}</strong><small>{r.amount??0}%</small><Progress value={r.amount??0} label={r.name}/></div>)}{savings.slice(0,1).map(r=><div key={r.id} className="goal-item"><strong>{r.name}</strong><small>{money(savingsPlan(r,records,day).saved)} / {money(r.target??0)}</small><Progress value={savingsPlan(r,records,day).saved/(r.target||1)*100} label={r.name}/></div>)}{debt[0]&&<Link className="text-link" to="/debt">{debt[0].name} · {niceDay(debt[0].next!)} · {money(debt[0].amount??0)}</Link>}{!goals.length&&!savings.length&&!debt.length&&<Empty><Link to="/goals">Set a goal</Link></Empty>}</section>,
    Journal:<section className="panel reflection"><div className="card-head"><div><h2><NotebookPen size={18}/> Weekly reflection</h2><p>What went well this week?</p></div></div><Link className="secondary" to="/journal">Open journal <ArrowUpRight size={15}/></Link><Link className="text-link" to="/weekly">View weekly review <ArrowUpRight size={14}/></Link></section>
  }
  const metrics=[
    {label:'Total balance',value:money(balance),caption:'Across all accounts',icon:Wallet,color:'lime',path:'/accounts'},
    {label:'Monthly income',value:money(income),caption:'Received this month',icon:ArrowDownLeft,color:'green',path:'/transactions'},
    {label:'Monthly expenses',value:money(expenses),caption:limit?money(limit-expenses)+' budget remaining':'Spent this month',icon:ArrowUpRight,color:'orange',path:'/budgets'},
    {label:'Study today',value:duration(studied),caption:'of '+duration(profile.study*60)+' daily goal',icon:Clock,color:'purple',path:'/timer'}
  ]
  function reorder(index:number,direction:number){
    const widgets=[...profile.widgets]
    const destination=index+direction
    if(destination<0||destination>=widgets.length)return
    ;[widgets[index],widgets[destination]]=[widgets[destination],widgets[index]]
    void db.preferences.update('profile',{widgets})
  }
  return <>
    <div className="welcome"><div className="date-label"><Sun size={15}/>{niceDay(day,{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</div><div className="page-heading"><div><h1>{greeting}{profile.name?', '+profile.name:''}<span className="greeting-dot">.</span></h1><p>Here’s what’s happening across your life today.</p></div><div className="actions"><button className="secondary" onClick={()=>setCustom(true)}><SlidersHorizontal size={16}/> Customize</button><button className="primary" onClick={quick}><Plus size={18}/> Quick add</button></div></div></div>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <div className="metrics">{metrics.map(({label,value,caption,icon:Icon,color,path})=><Link to={path} className="panel metric" key={label}><div className="metric-top"><span className={'metric-icon '+color}><Icon size={17}/></span><ArrowUpRight size={15} className="muted"/></div><div className="metric-label">{label}</div><strong>{value}</strong><small>{caption}</small></Link>)}</div>
    <div className="dashboard-grid">{profile.widgets.filter(widget=>!profile.hidden.includes(widget)).map(widget=><div className="dashboard-cell" key={widget}>{cards[widget as keyof typeof cards]}</div>)}</div>
    <div className="dashboard-footer"><span>Monthly cash flow <strong>{money(net)}</strong></span><span>Stored on this device</span></div>
    {custom&&<Modal title="Customize dashboard" close={()=>setCustom(false)}>{profile.widgets.map((widget,i)=><div className="widget-row" key={widget}><label><input type="checkbox" checked={!profile.hidden.includes(widget)} onChange={e=>void db.preferences.update('profile',{hidden:e.target.checked?profile.hidden.filter(w=>w!==widget):[...profile.hidden,widget]})}/>{widget}</label><button className="icon-btn" aria-label={'Move '+widget+' up'} disabled={!i} onClick={()=>reorder(i,-1)}><ChevronUp size={17}/></button><button className="icon-btn" aria-label={'Move '+widget+' down'} disabled={i===profile.widgets.length-1} onClick={()=>reorder(i,1)}><ChevronDown size={17}/></button></div>)}</Modal>}
  </>
}
