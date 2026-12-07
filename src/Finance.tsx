import {useState} from 'react'
import {Link} from 'react-router-dom'
import {Bar,BarChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import {accountBalance,formatMoney,ledger,minorScale,moneyToMinor,niceDay,shiftDay} from './data'
import {debtStatus,recurringRows} from './insights'
import type {Draft} from './Editor'
import {Empty,Heading,type Context} from './ui'

export default function Finance({records,profile,day,path,edit}:Context&{path:string;edit:(draft:Draft)=>void}){
 const [month,setMonth]=useState(day.slice(0,7))
 const [scenario,setScenario]=useState<{income:number;expenses:number;savings:number;repayment:number}>()
 const [error,setError]=useState('')
 const money=(value:number)=>formatMoney(value,profile.currency)
 const total=ledger(records.filter(r=>r.date.startsWith(month)))
 const balance=records.filter(r=>r.type==='account').reduce((sum,r)=>sum+accountBalance(r,records),0)
 const months=Array.from({length:6},(_,i)=>{
   const date=new Date(month+'-01T00:00:00Z')
   date.setUTCMonth(date.getUTCMonth()+i-5)
   const iso=date.toISOString().slice(0,10)
   const {income,expenses}=ledger(records.filter(r=>r.date.startsWith(iso.slice(0,7))))
   return {month:niceDay(iso,{month:'short'}),income:income/minorScale(profile.currency),expenses:expenses/minorScale(profile.currency)}
 })
 const categories=new Map<string,number>()
 for(const row of records)if(row.type==='transaction'&&row.status==='Expense'&&row.date.startsWith(month)){
   const key=row.category||'Uncategorized'
   categories.set(key,(categories.get(key)??0)+(row.amount??0))
 }
 const upcoming=records.filter(r=>r.type==='debt').map(r=>({...r,next:debtStatus(r,records).next})).filter(r=>r.next&&r.next<=shiftDay(day,30)).sort((a,b)=>a.next!.localeCompare(b.next!))
 const scheduled=recurringRows(records,'transaction',day,shiftDay(day,30)).sort((a,b)=>a.date.localeCompare(b.date))
 const savingRate=total.income>0?(total.net/total.income*100).toFixed(1)+'%':'—'
 const metrics=path==='/analytics'?[['Income',money(total.income)],['Spending',money(total.expenses)],['Net cash flow',money(total.net)],['Savings rate',savingRate]]:[['Account balance',money(balance)],['Income',money(total.income)],['Spending',money(total.expenses)],['Net cash flow',money(total.net)]]
 if(path==='/simulator')return <><Heading title="What-if Simulator" detail="Explore a monthly scenario without changing your ledger."/><div className="panel"><h2>Monthly scenario</h2><form className="form-grid settings-form" onSubmit={e=>{
   e.preventDefault();setError('')
   try{
     const data=new FormData(e.currentTarget)
     const amount=(name:string)=>{const value=moneyToMinor(String(data.get(name)),profile.currency);if(value<0)throw Error('Use nonnegative amounts.');return value}
     setScenario({income:amount('income'),expenses:amount('expenses'),savings:amount('savings'),repayment:amount('repayment')})
   }catch(err){setError((err as Error).message)}
 }}><label>Income<input name="income" required inputMode="decimal" defaultValue={total.income/minorScale(profile.currency)}/></label><label>Regular expenses<input name="expenses" required inputMode="decimal" defaultValue={total.expenses/minorScale(profile.currency)}/></label><label>Savings contributions<input name="savings" required inputMode="decimal" defaultValue="0"/></label><label>Additional debt payments<input name="repayment" required inputMode="decimal" defaultValue="0"/></label>{error&&<p className="form-error wide" role="alert">{error}</p>}<div className="wide"><button className="primary">Calculate scenario</button></div></form></div>{scenario&&<div className="panel scenario"><h2>Monthly amount left</h2><strong>{money(scenario.income-scenario.expenses-scenario.savings-scenario.repayment)}</strong><p>{money(scenario.income-scenario.expenses-scenario.savings-scenario.repayment-total.net)} difference from recorded {month} cash flow</p></div>}</>
 return <><Heading title={path==='/analytics'?'Financial Analytics':'Financial Overview'} detail="Track what comes in, what goes out, and what’s available." actions={<label>Reporting month <input type="month" value={month} onChange={e=>{if(e.target.value)setMonth(e.target.value)}}/></label>}/>
 <div className="metrics">{metrics.map(([label,value])=><div className="panel metric" key={label}><div className="metric-label">{label}</div><strong>{value}</strong></div>)}</div>
 <div className="dashboard-grid"><section className="panel"><div className="card-head"><div><h2>Income and spending</h2><p>Six months ending {month}</p></div></div><div className="chart-legend"><span>Income</span><span>Expenses</span></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={months}><CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 4"/><XAxis dataKey="month" fontSize={11} axisLine={false} tickLine={false}/><YAxis width={42} fontSize={11} axisLine={false} tickLine={false}/><Tooltip formatter={v=>money(Number(v)*minorScale(profile.currency))}/><Bar dataKey="income" name="Income" fill="var(--accent)" isAnimationActive={false} radius={[4,4,0,0]}/><Bar dataKey="expenses" name="Expenses" fill="#a992ef" isAnimationActive={false} radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div></section>
 <section className="panel"><div className="card-head"><h2>Spending by category</h2><Link className="text-link" to="/transactions">Transactions</Link></div>{categories.size?<div className="agenda">{[...categories].sort((a,b)=>b[1]-a[1]).map(([category,value])=><div className="agenda-row" key={category}><strong>{category}</strong><time>{money(value)}</time></div>)}</div>:<Empty>No expenses in this month.</Empty>}</section></div>
 <section className="panel scenario"><div className="card-head"><h2>Upcoming installments</h2><Link className="text-link" to="/debt">EMI & Debt</Link></div>{upcoming.map(r=><div className="agenda-row" key={r.id}><strong>{r.name}</strong><time>{niceDay(r.next!)} · {money(r.amount??0)}</time></div>)}{!upcoming.length&&<Empty>No installments due in the next 30 days.</Empty>}</section>
 <section className="panel scenario"><div className="card-head"><div><h2>Expected recurring transactions</h2><p>Next 30 days · Add an occurrence to record it in the ledger.</p></div></div>{scheduled.length?scheduled.map(r=><div className="agenda-row" key={r.id+r.date}><div><strong>{r.name}</strong><small>{niceDay(r.date)} · {r.status}</small></div><time>{money(r.amount??0)}</time><button className="secondary" onClick={()=>edit({type:'transaction',entry:r,occurrence:true})}>Record</button></div>):<Empty>No recurring transactions scheduled.</Empty>}</section>
 </>
}
