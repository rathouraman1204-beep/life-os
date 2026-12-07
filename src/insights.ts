import {shiftDay,type Entry} from './data'

export function cashTotals(entries:Entry[],ref:string,kind:'payment'|'contribution'){
 const matching=entries.filter(r=>r.type===kind&&r.ref===ref)
 return {count:matching.length,amount:matching.reduce((sum,r)=>sum+(r.amount??0),0)}
}

export function savingsPlan(goal:Entry,entries:Entry[],today:string){
 const saved=(goal.amount??0)+cashTotals(entries,goal.id,'contribution').amount
 const remaining=Math.max(0,(goal.target??0)-saved)
 const days=Math.max(0,Math.round((Date.parse(goal.date)-Date.parse(today))/86400000))
 const perMonth=days>0?Math.ceil(remaining*30/days):null
 const recent=entries.filter(r=>r.type==='contribution'&&r.ref===goal.id&&r.date>shiftDay(today,-30)&&r.date<=today).reduce((sum,r)=>sum+(r.amount??0),0)
 return {saved,remaining,perMonth,estimate:remaining>0&&recent>0?shiftDay(today,Math.min(365000,Math.ceil(remaining*30/recent))):null}
}

export function budgetStatus(budget:Entry,entries:Entry[],today:string){
 const month=budget.date.slice(0,7)
 const spent=entries.filter(r=>r.type==='transaction'&&r.status==='Expense'&&r.date.startsWith(month)&&(!budget.category||r.category===budget.category)).reduce((sum,r)=>sum+(r.amount??0),0)
 const remaining=(budget.amount??0)-spent
 const [year,number]=month.split('-').map(Number)
 const lastDay=new Date(Date.UTC(year,number,0)).getUTCDate()
 const days=month===today.slice(0,7)?lastDay-Number(today.slice(8))+1:month>today.slice(0,7)?lastDay:0
 return {spent,remaining,daily:days?Math.floor(Math.max(0,remaining)/days):null}
}

export function habitScheduled(habit:Entry,date:string){
 return habit.status!=='Custom'||Boolean(habit.days?.includes(new Date(date).getUTCDay()))
}

export function habitStats(habit:Entry, entries:Entry[], today:string){
 const weekly=habit.status==='Weekly'
 const bucket=(day:string)=>weekly?shiftDay(day,-((new Date(day).getUTCDay()+6)%7)):day
 const checks=entries.filter(r=>r.type==='check'&&r.ref===habit.id&&r.date<=today&&habitScheduled(habit,r.date))
 const byPeriod=new Map<string,string>()
 for(const check of checks){
   const interval=bucket(check.date)
   if(byPeriod.get(interval)!=='Done')byPeriod.set(interval,check.status??'')
 }
 const step=weekly?7:1
 const advance=(day:string,direction:number)=>{
   let next=shiftDay(day,step*direction)
   for(let i=0;i<6&&!habitScheduled(habit,next);i++)next=shiftDay(next,direction)
   return next
 }
 let current=0,longest=0,chain=0,previous:string|undefined
 for(const [day,status] of [...byPeriod].sort(([a],[b])=>a.localeCompare(b))){
   if(previous&&day!==advance(previous,1))chain=0
   if(status==='Done')chain++
   longest=Math.max(longest,chain)
   previous=day
 }
 let day=bucket(today)
 if(!habitScheduled(habit,day)||!byPeriod.has(day))day=advance(day,-1)
 while(byPeriod.has(day)){
   if(byPeriod.get(day)==='Done')current++
   day=advance(day,-1)
 }
 return {current,longest,unit:weekly?'weeks':'days'}
}

function installmentDate(first:string,offset:number){
 const [year,month,day]=first.split('-').map(Number)
 const last=new Date(Date.UTC(year,month+offset,0)).getUTCDate()
 return new Date(Date.UTC(year,month+offset-1,Math.min(day,last))).toISOString().slice(0,10)
}

export function debtStatus(debt:Entry,entries:Entry[]){
 const payments=entries.filter(r=>r.type==='payment'&&r.ref===debt.id).sort((a,b)=>a.date.localeCompare(b.date))
 const remaining=Math.max(0,(debt.target??0)-payments.length)
 let principal=debt.principal??null
 if(principal!==null&&debt.annualRate!==undefined){
   for(const payment of payments)principal=Math.max(0,principal+Math.round(principal*debt.annualRate/1200)-(payment.amount??0))
 }else principal=null
 return {
   remaining,principal,
   next:remaining>0&&principal!==0?installmentDate(debt.date,payments.length):null,
   completion:debt.target?installmentDate(debt.date,debt.target-1):null,
   count:payments.length
 }
}

export function projectedOccurrences(template:Entry,start:string,end:string){
 if(!template.repeat||template.date>=end)return []
 const matches:string[]=[]
 if(template.repeat==='Weekly'){
   const gap=Math.round((Date.parse(start)-Date.parse(template.date))/86400000)
   for(let i=Math.max(1,Math.ceil(gap/7));;i++){
     const date=shiftDay(template.date,i*7)
     if(date>end)break
     matches.push(date)
   }
 }else{
   const [year,month]=template.date.split('-').map(Number)
   const [firstYear,firstMonth]=start.split('-').map(Number)
   for(let i=Math.max(1,(firstYear-year)*12+firstMonth-month);;i++){
     const date=installmentDate(template.date,i)
     if(date>end)break
     if(date>=start)matches.push(date)
   }
 }
 return matches
}

export function recurringRows(entries:Entry[],type:'task'|'transaction',start:string,end:string):Entry[]{
 const sources=entries.filter(r=>r.type===type)
 const existing=new Set(sources.filter(r=>r.series).map(r=>r.series+':'+r.date))
 return sources.flatMap(r=>projectedOccurrences(r,start,end).filter(date=>!existing.has(r.id+':'+date)).map(date=>({...r,date,status:type==='task'?'Open':r.status})))
}
