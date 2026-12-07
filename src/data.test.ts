import 'fake-indexeddb/auto'
import {beforeEach,describe,expect,it} from 'vitest'
import {accountBalance,backupSchema,dayInZone,db,defaults,elapsed,entrySchema,initialTimer,ledger,moneyToMinor,overlaps,removeEntry,saveEntry,type Entry} from './data'
import {budgetStatus,debtStatus,habitStats,recurringRows,savingsPlan} from './insights'
import {parseCSV} from './csv'

const date='2026-12-07'
function row(type:Entry['type'],fields:Partial<Entry>={}):Entry{
 return {id:crypto.randomUUID(),type,name:type,date,...fields}
}

describe('ledger',()=>{
 it('stores exact minor units and validates currency precision',()=>{
   expect(moneyToMinor('0.29')).toBe(29)
   expect(moneyToMinor('-150.01')).toBe(-15001)
   expect(moneyToMinor('120','JPY')).toBe(120)
   expect(()=>moneyToMinor('120.1','JPY')).toThrow()
   expect(()=>moneyToMinor('1.001')).toThrow()
 })
 it('changes account balances without counting transfers in cash flow',()=>{
   const bank=row('account',{amount:100000}),cash=row('account')
   const transactions=[
     row('transaction',{status:'Income',amount:2000,ref:bank.id}),
     row('transaction',{status:'Expense',amount:700,ref:cash.id}),
     row('transaction',{status:'Transfer',amount:1000,ref:bank.id,to:cash.id})
   ]
   expect(accountBalance(bank,transactions)).toBe(101000)
   expect(accountBalance(cash,transactions)).toBe(300)
   expect(ledger(transactions)).toEqual({income:2000,expenses:700,net:1300})
 })
 it('calculates remaining daily budget and excludes transfers',()=>{
   const budget=row('budget',{amount:10000,category:'Food'})
   const entries=[row('transaction',{status:'Expense',amount:2500,category:'Food'}),row('transaction',{status:'Transfer',amount:3000,category:'Food'})]
   expect(budgetStatus(budget,entries,date)).toEqual({spent:2500,remaining:7500,daily:300})
 })
 it('estimates principal from a supplied rate and logged payment',()=>{
   const debt=row('debt',{date:'2026-01-31',amount:9000,target:12,principal:100000,annualRate:12})
   const payment=row('payment',{ref:debt.id,amount:9000})
   expect(debtStatus(debt,[payment])).toMatchObject({principal:92000,next:'2026-02-28',remaining:11,completion:'2026-12-31'})
   expect(debtStatus({...debt,annualRate:undefined},[payment]).principal).toBeNull()
 })
 it('projects savings only when a contribution pace is available',()=>{
   const goal=row('savings',{amount:10000,target:40000,date:'2027-01-06'})
   expect(savingsPlan(goal,[],date)).toEqual({saved:10000,remaining:30000,perMonth:30000,estimate:null})
   const entries=[row('contribution',{ref:goal.id,amount:10000})]
   expect(savingsPlan(goal,entries,date)).toEqual({saved:20000,remaining:20000,perMonth:20000,estimate:'2027-02-05'})
 })
})
describe('storage and import',()=>{
 beforeEach(async()=>{await db.entries.clear();await db.preferences.clear()})
 it('rejects duplicate transactions and protects linked accounts',async()=>{
   const account=row('account')
   await saveEntry(account)
   const expense=row('transaction',{status:'Expense',amount:1234,ref:account.id})
   await saveEntry(expense)
   await expect(saveEntry({...expense,id:crypto.randomUUID()})).rejects.toThrow('identical')
   await expect(removeEntry(account.id)).rejects.toThrow('linked')
   await removeEntry(expense.id)
   await removeEntry(account.id)
   expect(await db.entries.count()).toBe(0)
 })
 it('validates backups before restoration',()=>{
   const account=row('account')
   const expense=row('transaction',{status:'Expense',amount:1234,ref:account.id})
   const snapshot={version:1,profile:defaults,entries:[account,expense]}
   expect(backupSchema.parse(JSON.parse(JSON.stringify(snapshot)))).toEqual(snapshot)
   expect(backupSchema.safeParse({...snapshot,entries:[expense]}).success).toBe(false)
   expect(backupSchema.safeParse({...snapshot,entries:[account,expense,{...expense,id:crypto.randomUUID()}]}).success).toBe(false)
   expect(entrySchema.safeParse({...expense,date:'2026-02-30'}).success).toBe(false)
 })
 it('parses commas, escaped quotes, and multiline CSV cells',()=>{
   expect(parseCSV('name,notes\r\n"Hello, world","one\n""two"""')).toEqual([['name','notes'],['Hello, world','one\n"two"']])
   expect(()=>parseCSV('name,"unclosed')).toThrow()
 })
})
describe('time and routines',()=>{
 it('uses a timezone-specific date',()=>{
   expect(dayInZone('Asia/Kolkata',new Date('2026-12-06T20:00:00Z'))).toBe(date)
 })
 it('uses wall-clock timestamps and honors paused state',()=>{
   expect(elapsed({...initialTimer,elapsed:4000,started:1000},9000)).toBe(12000)
   expect(elapsed({...initialTimer,elapsed:4000},9000)).toBe(4000)
 })
 it('detects overlaps across midnight and allows adjacent blocks',()=>{
   const overnight=row('task',{time:'22:00',end:'02:00'})
   expect(overlaps(overnight,row('task',{date:'2026-12-08',time:'01:00',end:'03:00'}))).toBe(true)
   expect(overlaps(overnight,row('task',{date:'2026-12-08',time:'02:00',end:'03:00'}))).toBe(false)
 })
 it('projects monthly recurrence with month-end clamping and recorded overrides',()=>{
   const template=row('task',{date:'2026-01-31',repeat:'Monthly'})
   expect(recurringRows([template],'task','2026-02-01','2026-03-31').map(r=>r.date)).toEqual(['2026-02-28','2026-03-31'])
   const saved=row('task',{date:'2026-02-28',series:template.id,status:'Done'})
   expect(recurringRows([template,saved],'task','2026-02-28','2026-02-28')).toEqual([])
 })
 it('keeps rest days neutral in streak length',()=>{
   const habit=row('habit',{status:'Daily'})
   const entries=['Done','Rest','Done'].map((status,i)=>row('check',{date:'2026-12-0'+(i+5),status,ref:habit.id}))
   expect(habitStats(habit,entries,date)).toEqual({current:2,longest:2,unit:'days'})
 })
})
