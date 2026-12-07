import Dexie, {type Table} from 'dexie'
import {z} from 'zod'

export const types = ['account','transaction','budget','debt','savings','subject','topic','session','skill','project','habit','check','goal','journal','task','payment','contribution','milestone'] as const
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const time = Date.parse(value)
  return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === value
})
export const entrySchema = z.object({
  id:z.uuid(), type:z.enum(types), name:z.string().trim().min(1).max(200), date:dateSchema,
  amount:z.number().int().safe().optional(), target:z.number().int().safe().optional(),
  principal:z.number().int().safe().positive().optional(), annualRate:z.number().min(0).max(100).optional(),
  priority:z.enum(['Low','Normal','High']).optional(),
  repeat:z.enum(['Weekly','Monthly']).optional(), days:z.array(z.number().int().min(0).max(6)).max(7).optional(), series:z.uuid().optional(),
  parentGoal:z.uuid().optional(), learningGoal:z.uuid().optional(), financialGoal:z.uuid().optional(),
  category:z.string().max(100).optional(), notes:z.string().max(100000).optional(),
  ref:z.uuid().optional(), to:z.uuid().optional(), status:z.string().optional(),
  time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  end:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  demo:z.boolean().optional()
}).superRefine((r, ctx) => {
  const positiveAmount=['budget','debt','session','payment','contribution'].includes(r.type)
  const invalidAmount=positiveAmount&&!(r.amount&&r.amount>0)
  const invalidSavings=r.type==='savings'&&(r.amount===undefined||r.amount<0||!(r.target&&r.target>0))
  const invalidGoal=r.type==='goal'&&(r.amount===undefined||r.amount<0||r.amount>100)
  const invalidDebt=r.type==='debt'&&(!(r.target&&r.target>0&&r.target<=1200)||r.annualRate!==undefined&&!r.principal)
  const missingLink=['topic','check','payment','contribution','milestone'].includes(r.type)&&!r.ref
  const invalidHabit=r.type==='habit'&&r.status==='Custom'&&!r.days?.length
  const invalidTime=r.type==='task'&&(Boolean(r.time)!==Boolean(r.end)||Boolean(r.time&&r.time===r.end))
  if(invalidAmount||invalidSavings||invalidGoal||invalidDebt||missingLink||invalidHabit||invalidTime){
    ctx.addIssue({code:'custom',message:'This record has missing or invalid values.'})
  }
  if(r.series&&(r.repeat||!['task','transaction'].includes(r.type))||r.repeat&&!['task','transaction'].includes(r.type)){
    ctx.addIssue({code:'custom',message:'Invalid recurring record.'})
  }
  if(r.type==='transaction' && (!(r.amount && r.amount>0) || !r.ref || !['Income','Expense','Transfer'].includes(r.status ?? '') || (r.status==='Transfer' && (!r.to || r.ref===r.to)))) {
    ctx.addIssue({code:'custom',message:'A transaction needs a positive amount and valid account selection.'})
  }
})
export type Entry = z.infer<typeof entrySchema>
export const timerSchema=z.object({started:z.number().nonnegative().nullable(),elapsed:z.number().nonnegative(),mode:z.enum(['Stopwatch','Pomodoro']),length:z.number().int().positive(),breakLength:z.number().int().positive(),subject:z.string(),topic:z.string(),notes:z.string(),phase:z.enum(['Focus','Break'])})
export type Timer=z.infer<typeof timerSchema>
export const initialTimer:Timer={started:null,elapsed:0,mode:'Stopwatch',length:25,breakLength:5,subject:'',topic:'',notes:'',phase:'Focus'}
export const preferencesSchema=z.object({
  id:z.literal('profile'), name:z.string().max(80), theme:z.enum(['dark','light','system']),
  timezone:z.string().refine(value => {try {new Intl.DateTimeFormat('en',{timeZone:value});return true}catch{return false}}),
  currency:z.string().regex(/^[A-Z]{3}$/), accent:z.string().regex(/^#[0-9a-f]{6}$/i),
  study:z.number().int().positive(), onboarded:z.boolean(), widgets:z.array(z.string()), hidden:z.array(z.string()), timer:timerSchema.optional()
})
export type Preferences=z.infer<typeof preferencesSchema>
export const defaults:Preferences={id:'profile',name:'',theme:'dark',timezone:'Asia/Kolkata',currency:'INR',accent:'#c8f36b',study:120,onboarded:false,widgets:['Finance','Study','Agenda','Habits','Goals','Journal'],hidden:[]}
export const db = new class extends Dexie {
  entries!:Table<Entry,string>
  preferences!:Table<Preferences,string>
  constructor(){
    super('life-os')
    this.version(1).stores({entries:'id,type,date,[type+date],ref,demo',preferences:'id'})
    this.version(2).stores({entries:'id,type,date,[type+date],ref,&[series+date]',preferences:'id'})
  }
}()
const referenceTypes:Partial<Record<Entry['type'],Entry['type']>>={transaction:'account',topic:'subject',session:'subject',check:'habit',payment:'debt',contribution:'savings',milestone:'goal'}
export function validateReferences(records:Entry[]) {
  const entries=new Map(records.map(r=>[r.id,r]))
  if(entries.size!==records.length) throw Error('Duplicate record IDs.')
  const occurrences=new Set<string>()
  for(const r of records){
    if(r.series){
      const key=r.series+':'+r.date
      if(occurrences.has(key))throw Error('This scheduled occurrence is already recorded.')
      occurrences.add(key)
    }
    if(r.ref && entries.get(r.ref)?.type!==referenceTypes[r.type]) throw Error('Missing or invalid linked record.')
    if(r.to && (r.type!=='transaction'||r.status!=='Transfer'||entries.get(r.to)?.type!=='account')) throw Error('Invalid transfer destination.')
    if(r.series && (r.series===r.id||entries.get(r.series)?.type!==r.type))throw Error('Invalid recurrence source.')
    if(r.parentGoal&&(r.type!=='task'||entries.get(r.parentGoal)?.type!=='goal'))throw Error('Invalid linked goal.')
    if(r.learningGoal&&(r.type!=='goal'||entries.get(r.learningGoal)?.type!=='subject'))throw Error('Invalid linked subject.')
    if(r.financialGoal&&(r.type!=='goal'||entries.get(r.financialGoal)?.type!=='savings'))throw Error('Invalid linked savings goal.')
  }
}
export async function saveEntry(input:Entry) {
  const entry=entrySchema.parse(input)
  await db.transaction('rw',db.entries,async()=>{
    const records=await db.entries.toArray()
    validateReferences([...records.filter(r=>r.id!==entry.id),entry])
    if(entry.type==='transaction' && records.some(r=>r.id!==entry.id && r.type==='transaction' && transactionKey(r)===transactionKey(entry))) throw Error('An identical transaction already exists.')
    await db.entries.put(entry)
  })
}
export function transactionKey(r:Entry){return JSON.stringify([r.name,r.date,r.status,r.amount,r.ref,r.to,r.category,r.notes])}
export async function clearDemo(){
  await db.transaction('rw',db.entries,async()=>{
    const rows=await db.entries.toArray()
    const sample=rows.filter(r=>r.demo)
    try{validateReferences(rows.filter(r=>!r.demo))}
    catch{throw Error('Update records linked to demo data before removing it.')}
    await db.entries.bulkDelete(sample.map(r=>r.id))
  })
}
export async function removeEntry(id:string) {
  await db.transaction('rw',db.entries,async()=>{
    if((await db.entries.toArray()).some(r=>r.ref===id||r.to===id||r.series===id||r.parentGoal===id||r.learningGoal===id||r.financialGoal===id)) throw Error('Remove or update linked records first.')
    await db.entries.delete(id)
  })
}
export const backupSchema=z.object({version:z.literal(1),profile:preferencesSchema,entries:z.array(entrySchema)}).superRefine((value,ctx)=>{
  try{
    validateReferences(value.entries)
    const keys=value.entries.filter(r=>r.type==='transaction').map(transactionKey)
    if(new Set(keys).size!==keys.length)throw Error('Duplicate transactions.')
  }catch(error){ctx.addIssue({code:'custom',message:(error as Error).message})}
})
export function download(name:string, contents:string, mime='application/json'){
  const url=URL.createObjectURL(new Blob([contents],{type:mime}))
  const link=document.createElement('a')
  link.href=url;link.download=name;link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export function dayInZone(zone:string,date=new Date()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date)
  return ['year','month','day'].map(type=>parts.find(p=>p.type===type)?.value).join('-')
}
export function shiftDay(day:string,offset:number){
  return new Date(Date.parse(day)+offset*86400000).toISOString().slice(0,10)
}
export function niceDay(day:string,options:Intl.DateTimeFormatOptions={month:'short',day:'numeric'}){
  return new Intl.DateTimeFormat('en-IN',{...options,timeZone:'UTC'}).format(new Date(day))
}
export function moneyToMinor(input:string,currency='INR'){
  const digits=new Intl.NumberFormat('en',{style:'currency',currency}).resolvedOptions().maximumFractionDigits ?? 2
  if(!/^-?\d+(\.\d+)?$/.test(input)) throw Error('Enter a valid amount.')
  const negative=input.startsWith('-'), [whole,fraction='']=input.replace(/^-/,'').split('.')
  if(fraction.length>digits) throw Error('Too many decimal places for this currency.')
  const value=Number(whole+fraction.padEnd(digits,'0'))*(negative?-1:1)
  if(!Number.isSafeInteger(value)) throw Error('Amount is outside the supported range.')
  return value
}
export function minorScale(currency:string){return 10**(new Intl.NumberFormat('en',{style:'currency',currency}).resolvedOptions().maximumFractionDigits ?? 2)}
export function formatMoney(value:number,currency='INR'){return new Intl.NumberFormat('en-IN',{style:'currency',currency,maximumFractionDigits:value%minorScale(currency)?undefined:0}).format(value/minorScale(currency))}
export function ledger(records:Entry[]){
  let income=0,expenses=0
  for(const r of records) if(r.type==='transaction'){
    if(r.status==='Income') income+=r.amount??0
    if(r.status==='Expense') expenses+=r.amount??0
  }
  return {income,expenses,net:income-expenses}
}
export function accountBalance(account:Entry,records:Entry[]){
  return records.reduce((sum,r)=>{
    if(r.type!=='transaction') return sum
    const amount=r.amount??0
    if(r.status==='Transfer')return sum+(r.to===account.id?amount:0)-(r.ref===account.id?amount:0)
    if(r.ref!==account.id)return sum
    return sum+(r.status==='Income'?amount:-amount)
  },account.amount??0)
}
export const elapsed=(timer:Timer,now=Date.now())=>timer.elapsed+(timer.started===null?0:Math.max(0,now-timer.started))
export function block(r:Pick<Entry,'date'|'time'|'end'>){
  if(!r.time||!r.end)return null
  const start=Date.parse(r.date+'T'+r.time+'Z'),end=Date.parse(r.date+'T'+r.end+'Z')
  return {start,end:end<start?end+86400000:end}
}
export function overlaps(a:Entry,b:Entry){
  const first=block(a),second=block(b)
  return Boolean(first&&second&&first.start<first.end&&second.start<second.end&&first.start<second.end&&second.start<first.end)
}
export async function seedDemo(day:string,currency:string){
  const scale=minorScale(currency)
  const rows:Entry[]=[]
  const add=(type:Entry['type'],name:string,extra:Partial<Entry>={})=>{
    const r:Entry={id:crypto.randomUUID(),type,name,date:day,demo:true,...extra}
    rows.push(r);return r.id
  }
  const bank=add('account','Primary bank account',{category:'Bank',amount:22650*scale})
  add('account','Cash wallet',{category:'Cash',amount:3000*scale})
  add('transaction','Monthly salary',{status:'Income',amount:46500*scale,ref:bank,category:'Salary',date:shiftDay(day,-Math.min(5,Number(day.slice(8))-1))})
  add('transaction','Rent and utilities',{status:'Expense',amount:15250*scale,ref:bank,category:'Essentials',date:shiftDay(day,-Math.min(3,Number(day.slice(8))-1))})
  add('transaction','Groceries',{status:'Expense',amount:4400*scale,ref:bank,category:'Food',date:shiftDay(day,-Math.min(1,Number(day.slice(8))-1))})
  add('budget','Monthly spending',{amount:32000*scale})
  add('debt','Laptop installment',{amount:2850*scale,target:6,date:shiftDay(day,4)})
  add('savings','Emergency fund',{amount:36000*scale,target:60000*scale,date:shiftDay(day,129)})
  const subject=add('subject','Web development',{category:'Programming'})
  add('topic','React fundamentals',{ref:subject,status:'In progress'})
  add('skill','TypeScript',{status:'In progress',category:'Programming'})
  const study=[65,95,45,105,75,35,55]
  for(let i=0;i<7;i++)add('session','Focused study',{ref:subject,amount:(i===6?90:study[i])*60,date:shiftDay(day,i-6)})
  add('task','Review calculus notes',{time:'10:00',end:'11:00',category:'Study',status:'Done'})
  add('task','Work on portfolio project',{time:'14:30',end:'16:00',category:'Project'})
  add('task','Weekly finance check-in',{time:'18:00',end:'18:30',category:'Finance'})
  const practice=add('habit','Code for 30 minutes',{category:'Growth',status:'Daily'})
  const read=add('habit','Read 10 pages',{category:'Learning',status:'Daily'})
  add('habit','Evening reflection',{category:'Mindfulness',status:'Daily'})
  for(const ref of [practice,read])add('check','Completed',{ref,status:'Done'})
  add('goal','Ship my portfolio site',{amount:65,category:'Career',date:shiftDay(day,36)})
  add('project','Personal portfolio',{category:'Web development',status:'In progress',date:shiftDay(day,36)})
  await db.transaction('rw',db.entries,async()=>{
    if(!(await db.entries.filter(r=>r.demo===true).count()))await db.entries.bulkAdd(rows)
  })
}
