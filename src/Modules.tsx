import {lazy,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowUpRight,Check,ChevronDown,ChevronUp,Download,Edit3,Plus,Search,Trash2,Upload} from 'lucide-react'
import {accountBalance,db,download,formatMoney,niceDay,removeEntry,saveEntry,shiftDay,type Entry} from './data'
import {budgetStatus,debtStatus,habitScheduled,habitStats,savingsPlan} from './insights'
import {exportTransactions,importTransactions} from './csv'
import {configs,stages,type Kind} from './records'
import {duration,Empty,Heading,Modal,Progress,type Context} from './ui'
import {links} from './navigation'
import type {Draft} from './Editor'
const Finance=lazy(()=>import('./Finance'))
import StudyTimer from './StudyTimer'
import StudyAnalytics from './StudyAnalytics'
import Roadmap from './Roadmap'
import Settings from './Settings'
import {Calendar,Review} from './Planning'

type Props=Context&{path:string;edit:(draft:Draft)=>void}
const routes:Record<string,Kind>={'/transactions':'transaction','/accounts':'account','/budgets':'budget','/debt':'debt','/savings':'savings','/learning':'subject','/timer':'session','/coding':'skill','/projects':'project','/habits':'habit','/goals':'goal','/journal':'journal'}
const descriptions:Record<string,string>={
 '/transactions':'Manage income, expenses, and transfers in one ledger.','/accounts':'View balances and activity across your accounts.','/budgets':'Plan monthly spending and see your remaining allowance.','/debt':'Track upcoming installments and record payments.','/savings':'Track contributions toward your savings targets.','/learning':'Organize subjects, topics, and revision dates.','/coding':'Track skills, milestones, and programming practice.','/projects':'Move projects through each stage from idea to completion.','/habits':'Make time for the routines that support you.','/goals':'Turn your long-term priorities into achievable steps.','/journal':'A private space to reflect, stored in this browser.'
}
export default function Modules(props:Props){
 const {path,edit}=props
 if(['/finance','/analytics','/simulator'].includes(path)) return <Finance {...props}/>
 if(['/settings','/data'].includes(path))return <Settings {...props}/>
 if(['/planner','/calendar'].includes(path))return <Calendar {...props}/>
 if(['/weekly','/monthly'].includes(path))return <Review {...props}/>
 if(path==='/timer')return <><StudyTimer {...props}/><StudyAnalytics {...props}/><RecordPage {...props} title="Session history" headingAction={false}/></>
 if(path==='/goals')return <><RecordPage {...props}/><Roadmap {...props}/><RecordPage {...props} override="milestone" title="Milestones" headingAction={false}/></>
 if(path==='/learning')return <><RecordPage {...props} extra={<button className="secondary" onClick={()=>edit({type:'topic'})}><Plus size={16}/> Add topic</button>}/><RecordPage {...props} override="topic" title="Topics" headingAction={false}/></>
 return <RecordPage {...props}/>
}

function RecordPage({records,profile,day,path,edit,override,title,extra,headingAction=true}:Props&{override?:Kind;title?:string;extra?:React.ReactNode;headingAction?:boolean}){
 const type=override??routes[path]
 const name=configs[type]?.name??'Record'
 const [query,setQuery]=useState('')
 const [filter,setFilter]=useState('')
 const [period,setPeriod]=useState(type==='budget'?day.slice(0,7):'')
 const [account,setAccount]=useState('')
 const [page,setPage]=useState(0)
 const [message,setMessage]=useState('')
 const [error,setError]=useState('')
 const [deleting,setDeleting]=useState<Entry>()
 const [details,setDetails]=useState<Entry>()
 const [expanded,setExpanded]=useState(false)
 const [date,setDate]=useState(day)
 const indexed=useMemo(()=>new Map(records.map(row=>[row.id,row])),[records])
 const rows=useMemo(()=>records.filter(r=>r.type===type&&(!filter||r.status===filter)&&(!period||r.date.startsWith(period))&&(!account||r.ref===account||r.to===account)&&[r.name,r.notes,r.category].some(s=>(s??'').toLowerCase().includes(query.trim().toLowerCase()))).sort((a,b)=>type==='goal'||type==='debt'?a.date.localeCompare(b.date):b.date.localeCompare(a.date)),[records,type,filter,period,account,query])
 const visible=rows.slice(page*25,(page+1)*25)
 const money=(value:number)=>formatMoney(value,profile.currency)
 const statuses=configs[type]?.fields.find(f=>f.key==='status')?.options??[]
 async function run(work:()=>Promise<unknown>,notice=''){
   setError('');setMessage('')
   try{await work();if(notice)setMessage(notice)}catch(err){setError((err as Error).message)}
 }
 function related(id:string,kind:Kind){return records.filter(row=>row.type===kind&&row.ref===id)}
 async function check(habit:Entry,status:string){
   await db.transaction('rw',db.entries,async()=>{
     const current=await db.entries.get(habit.id)
     if(!current||current.status==='Archived')return
     const existing=await db.entries.where('[type+date]').equals(['check',date]).filter(r=>r.ref===habit.id).first()
     if(existing&&existing.status===status)await db.entries.delete(existing.id)
     else await saveEntry({id:existing?.id??crypto.randomUUID(),type:'check',name:habit.name,date,ref:habit.id,status,demo:habit.demo})
   })
 }
 function summary(row:Entry){
   if(type==='account')return money(accountBalance(row,records))
   if(type==='transaction')return (row.status==='Expense'?'−':row.status==='Income'?'+':'')+money(row.amount??0)
   if(type==='session')return duration(row.amount??0)
   if(type==='savings')return money((row.amount??0)+related(row.id,'contribution').reduce((sum,r)=>sum+(r.amount??0),0))+' / '+money(row.target??0)
   if(type==='debt')return money(row.amount??0)+' per installment'
   if(type==='goal')return (row.amount??0)+'%'
   if(type==='budget')return money(row.amount??0)
   return row.status||'—'
 }
 function renderRow(row:Entry){
   const checked=records.find(r=>r.type==='check'&&r.ref===row.id&&r.date===date)
   const pct=type==='savings'?((row.amount??0)+related(row.id,'contribution').reduce((sum,r)=>sum+(r.amount??0),0))/(row.target||1)*100:type==='goal'?row.amount??0:undefined
   const budget=type==='budget'?budgetStatus(row,records,day):null
   const savings=type==='savings'?savingsPlan(row,records,day):null
   const streak=type==='habit'?habitStats(row,records,date):null
   const debt=type==='debt'?debtStatus(row,records):null
   const topics=type==='subject'?related(row.id,'topic'):[]
   return <div className="records-row" key={row.id} draggable={type==='project'} onDragStart={e=>e.dataTransfer.setData('text/plain',row.id)}>
     <div className="record-main"><button className="plain record-title" onClick={()=>{setDetails(row);setExpanded(false)}}>{row.name}</button><small>{[row.category,row.demo?'Demo':'',row.ref?indexed.get(row.ref)?.name:'',row.to?'→ '+indexed.get(row.to)?.name:'',niceDay(row.date)].filter(Boolean).join(' · ')}</small>
     {pct!==undefined&&<Progress value={pct} label={row.name}/>}
     {budget&&<><Progress value={budget.spent/(row.amount||1)*100} label={row.name}/><small>{budget.remaining<0?money(-budget.remaining)+' over budget':money(budget.remaining)+' remaining'} · {money(budget.spent)} spent{budget.daily!==null?' · '+money(budget.daily)+'/day available':''}</small></>}
     {savings&&<small>{money(savings.remaining)} to go{savings.perMonth!==null&&savings.remaining?' · '+money(savings.perMonth)+'/month to hit target':''}{savings.estimate?' · At recent pace: '+niceDay(savings.estimate,{month:'short',day:'numeric',year:'numeric'}):''}</small>}
     {streak&&<small>Current streak {streak.current} · Best {streak.longest} {streak.unit}</small>}
     {type==='subject'&&<small>{topics.filter(r=>r.status==='Completed').length}/{topics.length} topics complete · {duration(related(row.id,'session').reduce((sum,r)=>sum+(r.amount??0),0))} studied</small>}
     {debt&&<><Progress value={debt.count/(row.target||1)*100} label={row.name}/><small>{debt.remaining} scheduled installments remaining{debt.next?' · Next '+niceDay(debt.next):''}{debt.completion?' · Scheduled through '+niceDay(debt.completion,{month:'short',year:'numeric'}):''}</small><small>{debt.principal===null?'Principal estimate needs principal and annual rate.':'Estimated principal '+money(debt.principal)+' at one payment per month.'}</small></>}
     {type==='habit'&&<small>{related(row.id,'check').filter(r=>r.status==='Done'&&r.date>=shiftDay(date,-6)&&r.date<=date).length} check-ins over the last 7 days</small>}
     {type==='habit'&&!habitScheduled(row,date)&&<small>Unscheduled day</small>}
     </div>
     <div className="record-end"><span className={'record-number '+(row.status==='Income'?'positive':'')}>{summary(row)}</span>
      {type==='habit'&&row.status!=='Archived'&&habitScheduled(row,date)&&<><button className={checked?.status==='Done'?'primary':'secondary'} onClick={()=>void run(()=>check(row,'Done'))} aria-pressed={checked?.status==='Done'}><Check size={15}/> Done</button><button className="secondary" aria-pressed={checked?.status==='Rest'} onClick={()=>void run(()=>check(row,'Rest'))}>Rest</button></>}
      {type==='savings'&&<button className="secondary" onClick={()=>edit({type:'contribution',ref:row.id})}>Contribute</button>}
      {debt&&debt.next&&<button className="secondary" onClick={()=>edit({type:'payment',ref:row.id})}>Log payment</button>}
      <button className="icon-btn" aria-label={'Edit '+row.name} onClick={()=>edit({type,entry:row})}><Edit3 size={15}/></button>
      <button className="icon-btn" aria-label={'Delete '+row.name} onClick={()=>setDeleting(row)}><Trash2 size={15}/></button>
     </div></div>
 }
 return <>
   <Heading title={title??links.find(link=>link[1]===path)?.[0]??name} detail={headingAction?descriptions[path]:undefined} actions={headingAction?<>{extra}<button className="primary" onClick={()=>edit({type,date:type==='budget'&&period?period+'-01':undefined})}><Plus size={17}/> Add {name.toLowerCase()}</button></>:undefined}/>
   {error&&<p className="form-error" role="alert">{error}</p>}{message&&<p className="notice" role="status">{message}</p>}
   <div className="panel records">
     <div className="filters">
       <label className="inline-search"><Search size={17}/><input aria-label={'Search '+name.toLowerCase()+' records'} placeholder="Search records…" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></label>
       {statuses.length>0&&<select aria-label="Filter by status" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0)}}><option value="">All statuses</option>{statuses.filter(Boolean).map(value=><option key={value}>{value}</option>)}</select>}
       {(type==='transaction'||type==='budget')&&<input type="month" aria-label="Filter by month" value={period} onChange={e=>{setPeriod(e.target.value);setPage(0)}}/>}
       {type==='transaction'&&<><select aria-label="Filter by account" value={account} onChange={e=>{setAccount(e.target.value);setPage(0)}}><option value="">All accounts</option>{records.filter(r=>r.type==='account').map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select><button className="secondary" onClick={()=>exportTransactions(rows,profile.currency)}><Download size={16}/> CSV</button><label className="secondary file-button"><Upload size={16}/> Import CSV<input type="file" accept=".csv,text/csv" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void run(async()=>{const added=await importTransactions(file,profile.currency);setMessage(added+' transactions imported.')},'')}}/></label></>}
       {type==='habit'&&<input type="date" aria-label="Habit check-in date" value={date} max={day} onChange={e=>{if(e.target.value)setDate(e.target.value)}}/>}
       {type==='journal'&&<><Link to="/calendar?show=journal" className="secondary">Calendar <ArrowUpRight size={15}/></Link><button className="secondary" onClick={()=>download('life-os-journal.json',JSON.stringify(rows,null,2))}><Download size={16}/> Export journal</button></>}
     </div>
     {type==='project'?<div className="kanban">{stages.map(stage=><div key={stage} className="kanban-lane" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const row=indexed.get(e.dataTransfer.getData('text/plain'));if(row?.type==='project')void run(()=>db.entries.update(row.id,{status:stage}))}}><h3>{stage} <small>{rows.filter(r=>r.status===stage).length}</small></h3>{rows.filter(r=>r.status===stage).map(renderRow)}</div>)}</div>:visible.length?visible.map(renderRow):<Empty>{query||filter?'No matching records.':<>No {name.toLowerCase()} records yet. <button className="text-link" onClick={()=>edit({type})}>Add one</button></>}</Empty>}
     {type!=='project'&&rows.length>25&&<div className="pagination"><span>{page*25+1}–{Math.min((page+1)*25,rows.length)} of {rows.length}</span><button className="icon-btn" aria-label="Previous page" disabled={page===0} onClick={()=>setPage(page-1)}><ChevronUp size={16}/></button><button className="icon-btn" aria-label="Next page" disabled={(page+1)*25>=rows.length} onClick={()=>setPage(page+1)}><ChevronDown size={16}/></button></div>}
   </div>
   {deleting&&<Modal title={'Delete '+deleting.name+'?'} close={()=>setDeleting(undefined)}><div className="stack"><p>This record will be permanently removed from this browser.</p>{error&&<p className="form-error" role="alert">{error}</p>}<div className="actions"><button className="secondary" onClick={()=>setDeleting(undefined)}>Cancel</button><button className="danger" onClick={()=>void run(async()=>{await removeEntry(deleting.id);setDeleting(undefined);setPage(0)},'Record deleted.')}>Delete record</button></div></div></Modal>}
   {details&&<Modal title={details.name} close={()=>setDetails(undefined)}><div className="stack"><div className="muted">{niceDay(details.date)} · {summary(details)}</div>{details.notes&&(type==='journal'?<JournalText text={details.notes}/>:<p className="preserve">{details.notes}</p>)}
    {type==='account'&&<><button className="secondary" onClick={()=>setExpanded(!expanded)}>{expanded?'Hide':'Show'} account history</button>{expanded&&records.filter(r=>r.type==='transaction'&&(r.ref===details.id||r.to===details.id)).map(r=><div className="agenda-row" key={r.id}><strong>{r.name}</strong><time>{money(r.amount??0)} · {niceDay(r.date)}</time></div>)}</>}
    {type==='habit'&&<><h3>Last 28 days</h3><div className="heatmap">{Array.from({length:28},(_,i)=>shiftDay(date,i-27)).map(day=>{
      const status=records.find(r=>r.type==='check'&&r.ref===details.id&&r.date===day)?.status??(habitScheduled(details,day)?'No check-in':'Unscheduled')
      const label=niceDay(day)+' · '+status
      return <span key={day} role="img" title={label} aria-label={label} style={{background:status==='Done'?'var(--accent)':status==='Rest'?'var(--purple)':'var(--raised)'}}/>
    })}</div></>}
    {(['debt','savings','habit','subject'] as Kind[]).includes(type)&&<>{related(details.id,type==='debt'?'payment':type==='savings'?'contribution':type==='habit'?'check':'topic').map(r=><div className="agenda-row" key={r.id}><strong>{r.name}</strong><time>{r.amount?money(r.amount)+' · ':''}{niceDay(r.date)} {r.status}</time>{r.type!=='check'&&<button className="icon-btn" aria-label={'Edit '+r.name} onClick={()=>{setDetails(undefined);edit({type:r.type,entry:r})}}><Edit3 size={15}/></button>}</div>)}</>}
    {type==='goal'&&<><h3>Linked steps</h3>
      {records.filter(r=>r.parentGoal===details.id).map(r=><div key={r.id} className="agenda-row"><button className="record-title" onClick={()=>{setDetails(undefined);edit({type:'task',entry:r})}}>{r.name}</button><time>{r.status} · {niceDay(r.date)}</time></div>)}
      {details.learningGoal&&<Link to="/learning" className="text-link">Subject · {indexed.get(details.learningGoal)?.name}</Link>}
      {details.financialGoal&&<Link to="/savings" className="text-link">Savings · {indexed.get(details.financialGoal)?.name}</Link>}
      <button className="secondary" onClick={()=>{setDetails(undefined);edit({type:'task',parentGoal:details.id})}}><Plus size={15}/> Add linked task</button>
    </>}
    {type==='journal'&&!details.notes&&<Empty>This entry has no text.</Empty>}
    <button className="secondary" onClick={()=>{setDetails(undefined);edit({type,entry:details})}}><Edit3 size={15}/> Edit {name.toLowerCase()}</button>
   </div></Modal>}
 </>
}

function JournalText({text}:{text:string}){
 return <div className="journal-text">{text.split('\n').map((line,i)=><p key={i}>{line.startsWith('- ')?'• ':''}{(line.startsWith('- ')?line.slice(2):line).split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map((part,j)=>part.startsWith('**')&&part.endsWith('**')?<strong key={j}>{part.slice(2,-2)}</strong>:part.length>2&&part.startsWith('*')&&part.endsWith('*')?<em key={j}>{part.slice(1,-1)}</em>:part)}</p>)}</div>
}
