import {db,download,entrySchema,minorScale,moneyToMinor,transactionKey,validateReferences,type Entry} from './data'
export const columns=['name','date','type','amount','account','destination','category','notes'] as const
export function parseCSV(input:string){
  const rows:string[][]=[]
  let row:string[]=[],value='',quoted=false,closed=false
  input=input.replace(/^\uFEFF/,'')
  for(let i=0;i<input.length;i++){
    const char=input[i]
    if(quoted){
      if(char==='"'&&input[i+1]==='"'){value+='"';i++}
      else if(char==='"'){quoted=false;closed=true}
      else value+=char
    }else if(char===','||char==='\n'||char==='\r'){
      row.push(value);value='';closed=false
      if(char!==','){
        if(char==='\r'&&input[i+1]==='\n')i++
        if(row.some(Boolean))rows.push(row)
        row=[]
      }
    }else if(char==='"'&&!value&&!closed)quoted=true
    else if(closed||char==='"')throw Error('Invalid CSV quoting.')
    else value+=char
  }
  if(quoted)throw Error('Unclosed CSV quote.')
  row.push(value)
  if(row.some(Boolean))rows.push(row)
  return rows
}
function encode(value:unknown){
 const input=String(value??'')
 const safe=/^\s*[=+\-@\t\r]/.test(input)?"'"+input:input
 return '"'+safe.replaceAll('"','""')+'"'
}
export function exportTransactions(records:Entry[],currency:string){
 const rows=records.filter(r=>r.type==='transaction').map(r=>[r.name,r.date,r.status,(r.amount??0)/minorScale(currency),r.ref,r.to,r.category,r.notes])
 download('life-os-transactions.csv',[columns,...rows].map(row=>row.map(encode).join(',')).join('\r\n'),'text/csv;charset=utf-8')
}
export async function importTransactions(file:File,currency:string){
 if(file.size>5*1024*1024)throw Error('Choose a CSV smaller than 5 MB.')
 const [header,...rows]=parseCSV(await file.text())
 if(!header||header.join(',')!==columns.join(','))throw Error('Use the column order in a LIFE OS CSV export. Account fields must contain existing account IDs.')
 return db.transaction('rw',db.entries,async()=>{
   const records=await db.entries.toArray()
   const keys=new Set(records.filter(r=>r.type==='transaction').map(transactionKey))
   const add:Entry[]=[]
   for(const [i,row] of rows.entries()){
     try{
       if(row.length!==columns.length)throw Error('Wrong column count.')
       const [name,date,status,amount,ref,to,category,notes]=row
       const entry=entrySchema.parse({id:crypto.randomUUID(),type:'transaction',name,date,status,amount:moneyToMinor(amount,currency),ref,to:to||undefined,category:category||undefined,notes:notes||undefined})
       const key=transactionKey(entry)
       if(keys.has(key))continue
       keys.add(key);add.push(entry)
     }catch(err){throw Error('CSV row '+(i+2)+'. '+(err as Error).message)}
   }
   validateReferences([...records,...add])
   await db.entries.bulkAdd(add)
   return add.length
 })
}
