import {useState} from 'react'
import {Download,Upload,Trash2,FlaskConical} from 'lucide-react'
import {backupSchema,clearDemo,db,defaults,download,preferencesSchema,seedDemo,type Entry,type Preferences} from './data'
import {Heading,Modal,type Context} from './ui'

export default function Settings({records,profile,day,path}:Context&{path:string}){
  const [notice,setNotice]=useState('')
  const [fault,setFault]=useState('')
  const [confirm,setConfirm]=useState<'delete'|'import'|'demo'>()
  const [text,setText]=useState('')
  const [backup,setBackup]=useState<{profile:Preferences;entries:Entry[]}>()
  const demo=records.some(r=>r.demo)
  async function action(work:()=>Promise<unknown>,message:string){
    setNotice('');setFault('')
    try{await work();setNotice(message);setConfirm(undefined)}catch(err){setFault((err as Error).message)}
  }
  return <><Heading title={path==='/settings'?'Settings':'Data & Backups'} detail={path==='/settings'?'Personalize your workspace and daily targets.':'Manage the data stored in this browser.'}/>
    {notice&&<p className="notice" role="status">{notice}</p>}
    {fault&&!confirm&&<p className="form-error" role="alert">{fault}</p>}
    {path==='/settings'?<section className="panel"><h2>Workspace preferences</h2><form className="form-grid settings-form" key={JSON.stringify({...profile,timer:undefined})} onSubmit={event=>{
      event.preventDefault()
      const data=new FormData(event.currentTarget)
      void action(()=>db.preferences.put(preferencesSchema.parse({...profile,name:String(data.get('name')).trim(),timezone:data.get('timezone'),currency:data.get('currency')??profile.currency,theme:data.get('theme'),accent:data.get('accent'),study:Number(data.get('study')),onboarded:true})),'Preferences saved.')
    }}>
      <label>Name<input name="name" maxLength={80} defaultValue={profile.name}/></label>
      <label>Timezone<input name="timezone" defaultValue={profile.timezone} required/></label>
      <label>Currency<select name="currency" defaultValue={profile.currency} disabled={records.some(r=>['account','transaction','budget','debt','savings'].includes(r.type))}>{[...new Set([profile.currency,'INR','USD','EUR','GBP','JPY','CAD','AUD','SGD','AED'])].map(currency=><option key={currency}>{currency}</option>)}</select><small>Currency changes are available before adding financial records.</small></label>
      <label>Daily study target (minutes)<input name="study" type="number" min="1" max="1440" required defaultValue={profile.study}/></label>
      <label>Theme<select name="theme" defaultValue={profile.theme}><option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option></select></label>
      <label>Accent<input name="accent" type="color" defaultValue={profile.accent}/></label>
      <div className="wide"><button className="primary">Save preferences</button></div>
    </form></section>:<div className="stack">
      <section className="panel backup-card"><div><h2>Back up your workspace</h2><p>Browser-local storage is not an encrypted vault. Clearing site data can erase these records. Backups contain your journal and other private data.</p></div><button className="primary" onClick={()=>void action(async()=>{
        const backup=await db.transaction('r',[db.preferences,db.entries],async()=>({version:1,profile:await db.preferences.get('profile')??profile,entries:await db.entries.toArray()}))
        download('life-os-backup-'+day+'.json',JSON.stringify(backup,null,2))
      },'Backup downloaded.')}><Download size={16}/> Export backup</button></section>
      <section className="panel backup-card"><div><h2>Restore a backup</h2><p>Import a LIFE OS backup to replace the current workspace after confirmation.</p></div><label className="secondary file-button"><Upload size={16}/> Choose backup<input type="file" accept=".json,application/json" onChange={async e=>{
        const file=e.target.files?.[0];e.target.value=''
        if(!file)return
        setFault('');setNotice('')
        try{
          if(file.size>25*1024*1024)throw Error('Choose a backup smaller than 25 MB.')
          setBackup(backupSchema.parse(JSON.parse(await file.text())))
          setConfirm('import')
        }catch(err){setFault('The file could not be imported. '+(err as Error).message)}
      }}/></label></section>
      <section className="panel backup-card"><div><h2>Demo records</h2><p>Sample accounts, study sessions, tasks and goals let you explore the workspace.</p></div><button className="secondary" onClick={()=>demo?(setFault(''),setConfirm('demo')):void action(()=>seedDemo(day,profile.currency),'Demo records added.')}><FlaskConical size={16}/> {demo?'Remove demo data':'Load demo data'}</button></section>
      <section className="panel backup-card"><div><h2>Delete workspace data</h2><p>Erase the records and preferences stored in this browser.</p></div><button className="danger" onClick={()=>{setText('');setFault('');setConfirm('delete')}}><Trash2 size={16}/> Delete all data</button></section>
    </div>}
    {confirm&&<Modal title={confirm==='delete'?'Delete all data':confirm==='demo'?'Remove demo data':'Restore backup'} close={()=>setConfirm(undefined)}><div className="stack">
      {confirm==='delete'?<label>Type DELETE to confirm<input value={text} onChange={e=>setText(e.target.value)}/></label>:<p>{confirm==='import'?'This will replace your current records and preferences with '+backup?.entries.length+' backed-up records.':'This removes the sample records from your workspace.'}</p>}
      {fault&&<p className="form-error" role="alert">{fault}</p>}
      <div className="actions"><button className="secondary" onClick={()=>setConfirm(undefined)}>Cancel</button><button className={confirm==='import'?'primary':'danger'} disabled={confirm==='delete'&&text!=='DELETE'} onClick={()=>void action(async()=>{
        if(confirm==='demo'){await clearDemo();return}
        await db.transaction('rw',[db.entries,db.preferences],async()=>{
          await db.entries.clear()
          if(confirm==='import'&&backup){await db.entries.bulkAdd(backup.entries);await db.preferences.put(backup.profile)}
          else await db.preferences.put({...defaults,onboarded:true})
        })
      },confirm==='import'?'Backup restored.':confirm==='demo'?'Demo records removed.':'Workspace cleared.')}>Confirm</button></div>
    </div></Modal>}
  </>
}
