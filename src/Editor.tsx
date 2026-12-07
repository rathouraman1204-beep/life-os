import {useRef,useState,type FormEvent} from 'react'
import {entrySchema,minorScale,moneyToMinor,overlaps,saveEntry,type Entry} from './data'
import {Modal,type Context} from './ui'
import {configs,type Kind} from './records'

export interface Draft {type:Kind; entry?:Entry; ref?:string; date?:string; occurrence?:boolean; parentGoal?:string}

export default function Editor({draft,close,records,profile,day}:Context&{draft:Draft;close:()=>void}){
  const config=configs[draft.type]!
  const scale=minorScale(profile.currency)
  const existing=draft.entry
  const [kind,setKind]=useState(existing?.status??(draft.type==='transaction'?'Expense':''))
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [allowConflict,setAllowConflict]=useState(false)
  const journal=useRef<HTMLTextAreaElement>(null)
  function format(prefix:string,suffix:string,fallback:string){
    const input=journal.current
    if(!input)return
    const selected=input.value.slice(input.selectionStart,input.selectionEnd)||fallback
    input.setRangeText(prefix+selected+suffix,input.selectionStart,input.selectionEnd,'end')
    input.focus()
  }
  const fields=config.fields.filter(field=>(draft.type!=='transaction'||field.key!=='to'||kind==='Transfer')&&(field.key!=='repeat'||!existing?.series&&!draft.occurrence))
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    setBusy(true)
    setError('')
    try{
      const data=new FormData(event.currentTarget)
      const record:Entry={id:draft.occurrence?crypto.randomUUID():existing?.id??crypto.randomUUID(),type:draft.type,name:String(data.get('name')),date:day,demo:existing?.demo,series:draft.occurrence?existing?.id:existing?.series}
      for(const field of fields){
        const value=String(data.get(field.key)??'').trim()
        if(!value)continue
        if(field.key==='amount'||field.key==='target'||field.key==='principal'||field.key==='annualRate'){
          const number=field.input==='money'?moneyToMinor(value,profile.currency):Number(value)
          const normalized=field.input==='money'?number/scale:number
          if(!(field.input==='decimal'?Number.isFinite(number):Number.isSafeInteger(number))||normalized<(field.min??0)||normalized>(field.max??Infinity))throw Error('Check '+field.label.toLowerCase()+'.')
          record[field.key]=draft.type==='session'?number*60:number
        }else if(field.key==='repeat'){
          if(value==='Weekly'||value==='Monthly')record.repeat=value
        }else if(field.key==='priority'){
          if(value==='Normal'||value==='High'||value==='Low')record.priority=value
        }else{
          record[field.key]=value
        }
      }
      if(record.type==='habit')record.days=record.status==='Custom'?data.getAll('habitDays').map(Number):existing?.days
      const validated=entrySchema.parse(record)
      if(draft.type==='task'){
        if(Boolean(record.time)!==Boolean(record.end)||record.time&&record.time===record.end)throw Error('Choose distinct start and end times, or leave both blank.')
        const conflict=records.find(r=>r.id!==record.id&&r.type==='task'&&overlaps(r,record))
        if(conflict&&!allowConflict){setAllowConflict(true);throw Error('This overlaps with “'+conflict.name+'”. Save again to keep both time blocks.')}
      }
      await saveEntry(validated)
      close()
    }catch(error){setError((error as Error).message)}finally{setBusy(false)}
  }
  return <Modal title={(existing?'Edit ':'Add ')+config.name.toLowerCase()} close={close}><form className="form-grid" onSubmit={submit} onChange={()=>setAllowConflict(false)}>
    <label className="wide">{draft.type==='journal'?'Title':'Name'}<input name="name" required maxLength={200} defaultValue={existing?.name} autoFocus/></label>
    {fields.map(field=>{
      const initial=existing?.[field.key]??(field.key==='date'?draft.date??day:field.key==='ref'?draft.ref:field.key==='parentGoal'?draft.parentGoal:undefined)
      const value=field.input==='money'&&typeof initial==='number'?initial/scale:draft.type==='session'&&field.key==='amount'&&typeof initial==='number'?initial/60:initial
      return <label className={field.input==='memo'?'wide':''} key={field.key}>{field.label}
        {field.options?<select aria-label={field.label} name={field.key} defaultValue={value} onChange={field.key==='status'?e=>setKind(e.target.value):undefined}>{field.options.map(option=><option value={option} key={option}>{option||(field.key==='repeat'?'Never':'Choose mood')}</option>)}</select>
        :field.input==='reference'?<select aria-label={field.label} name={field.key} defaultValue={value??''} required={field.required}><option value="">Select {field.label.toLowerCase()}</option>{records.filter(r=>r.type===field.reference).map(r=><option key={r.id} value={r.id}>{r.name}{r.demo?' (demo)':''}</option>)}</select>
        :field.input==='memo'?<>{draft.type==='journal'&&<span className="journal-tools"><button type="button" className="secondary" onClick={()=>format('**','**','Bold text')}>Bold</button><button type="button" className="secondary" onClick={()=>format('*','*','Emphasized text')}>Italic</button><button type="button" className="secondary" onClick={()=>format('\n- ','','List item')}>List</button></span>}<textarea ref={draft.type==='journal'?journal:undefined} name={field.key} defaultValue={value} rows={draft.type==='journal'?8:3} required={field.required}/></>
        :<input name={field.key} type={field.input==='money'?'text':field.input==='decimal'?'number':field.input??'text'} inputMode={field.input==='money'?'decimal':undefined} min={field.input==='number'||field.input==='decimal'?field.min:undefined} max={field.input==='number'||field.input==='decimal'?field.max:undefined} step={field.input==='decimal'?'any':undefined} defaultValue={value} required={field.required}/>}
      </label>
    })}
    {draft.type==='habit'&&kind==='Custom'&&<fieldset className="wide schedule-days"><legend>Scheduled days</legend>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((label,index)=><label key={label}><input name="habitDays" type="checkbox" value={index} defaultChecked={existing?.days?.includes(index)}/>{label}</label>)}</fieldset>}
    {error&&<p className="form-error wide" role="alert">{error}</p>}
    {draft.type==='journal'&&<details className="wide reflection-prompts"><summary>Reflection prompts</summary><ul><li>What did I learn today?</li><li>What went well?</li><li>What could I improve?</li><li>What deserves my attention tomorrow?</li></ul></details>}
    <div className="actions wide"><button className="secondary" type="button" onClick={close}>Cancel</button><button className="primary" disabled={busy}>Save {config.name.toLowerCase()}</button></div>
  </form></Modal>
}
