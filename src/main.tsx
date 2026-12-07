import {lazy,Suspense,useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,HashRouter,NavLink,Route,Routes,useLocation,useNavigate} from 'react-router-dom'
import {useLiveQuery} from 'dexie-react-hooks'
import {domAnimation,LazyMotion,m,useReducedMotion} from 'motion/react'
import {Aperture,ChevronLeft,ChevronRight,ChevronsUpDown,Command,Menu,Plus,Search,Sun,Moon,ArrowUpRight,ShieldCheck} from 'lucide-react'
import {clearDemo,dayInZone,db,defaults,seedDemo} from './data'
import {links,navigation} from './navigation'
import {configs,type Kind} from './records'
import type {Draft} from './Editor'
import {Modal} from './ui'
import './styles.css'

const Dashboard=lazy(()=>import('./Dashboard'))
const Modules=lazy(()=>import('./Modules'))
const Editor=lazy(()=>import('./Editor'))
const quickKinds:Kind[]=['transaction','task','journal','habit','goal','session','account','project']

function App(){
  const profile=useLiveQuery(()=>db.preferences.get('profile'))
  const records=useLiveQuery(()=>db.entries.toArray())
  const [ready,setReady]=useState(false)
  const [error,setError]=useState('')
  const [clock,setClock]=useState(()=>new Date())
  const [systemLight,setSystemLight]=useState(()=>matchMedia('(prefers-color-scheme: light)').matches)
  const [collapsed,setCollapsed]=useState(false)
  const [mobile,setMobile]=useState(false)
  const [palette,setPalette]=useState(false)
  const [quick,setQuick]=useState(false)
  const [query,setQuery]=useState('')
  const [draft,setDraft]=useState<Draft>()
  const [onboarding,setOnboarding]=useState(false)
  const location=useLocation()
  const navigate=useNavigate()
  const reduce=useReducedMotion()
  const prefs=profile??defaults
  const day=dayInZone(prefs.timezone,clock)
  const current=links.find(link=>link[1]===location.pathname)
  const isLight=prefs.theme==='light'||prefs.theme==='system'&&systemLight
  useEffect(()=>{
    db.transaction('rw',[db.entries,db.preferences],async()=>{
      if(await db.preferences.get('profile'))return
      await db.preferences.add(defaults)
      await seedDemo(dayInZone(defaults.timezone),defaults.currency)
    }).then(()=>setReady(true)).catch(err=>setError(String(err)))
  },[])
  useEffect(()=>{
    const handle=setInterval(()=>setClock(new Date()),30000)
    const mq=matchMedia('(prefers-color-scheme: light)')
    const change=(event:MediaQueryListEvent)=>setSystemLight(event.matches)
    mq.addEventListener('change',change)
    return ()=>{clearInterval(handle);mq.removeEventListener('change',change)}
  },[])
  useEffect(()=>{
    document.documentElement.dataset.theme=isLight?'light':'dark'
    document.documentElement.style.setProperty('--accent',prefs.accent)
  },[isLight,prefs.accent])
  useEffect(()=>{
    const handler=(event:KeyboardEvent)=>{
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
        event.preventDefault();setQuery('');setPalette(value=>!value)
      }
    }
    window.addEventListener('keydown',handler)
    return ()=>window.removeEventListener('keydown',handler)
  },[])
  useEffect(()=>{setMobile(false);window.scrollTo(0,0)},[location.pathname])
  const context={records:records??[],profile:prefs,day}
  const demo=context.records.some(r=>r.demo)
  async function finish(name:string,keepDemo:boolean){
    try{
      await db.transaction('rw',[db.entries,db.preferences],async()=>{
        if(!keepDemo)await clearDemo()
        await db.preferences.put({...prefs,name,onboarded:true})
      })
      setOnboarding(false)
      setError('')
    }catch(err){setError(String(err))}
  }
  return <div className={'app '+(collapsed?'collapsed':'')+(mobile?' mobile-open':'')}>
    <a className="skip" href="#main">Skip to content</a>
    {mobile&&<button aria-label="Close navigation" className="scrim" onClick={()=>setMobile(false)}/>}
    <aside className="sidebar">
      <div className="brand-row"><NavLink className="brand" to="/"><span className="brand-symbol"><Aperture size={23}/></span><span><strong>LIFE<span className="brand-os"> OS</span></strong><small>Architect Your Future.</small></span></NavLink><button className="collapse-btn icon-btn" aria-label={collapsed?'Expand sidebar':'Collapse sidebar'} onClick={()=>setCollapsed(v=>!v)}>{collapsed?<ChevronRight size={16}/>:<ChevronLeft size={16}/>}</button></div>
      <nav aria-label="Main navigation">{navigation.map(group=><div className="nav-group" key={group.label}><div className="nav-label">{group.label}</div>{group.links.map(([label,path,Icon])=><NavLink key={path} title={label} to={path} end><Icon size={16}/><span>{label}</span></NavLink>)}</div>)}</nav>
      <button className="profile" onClick={()=>navigate('/settings')}><span className="avatar">{(prefs.name||'LIFE OS').slice(0,2).toUpperCase()}</span><span><strong>{prefs.name||'My workspace'}</strong><small>Personal workspace</small></span><ChevronsUpDown size={14}/></button>
    </aside>
    <div className="content"><header className="topbar"><div className="breadcrumbs"><button className="icon-btn menu-btn" aria-label="Open navigation" onClick={()=>setMobile(!mobile)}><Menu size={20}/></button><span>Workspace</span><ChevronRight size={13}/><strong>{current?.[0]??'Page unavailable'}</strong></div><div className="header-actions">{demo&&<span className="demo-badge"><i/> Demo data</span>}<button className="search-btn" onClick={()=>{setQuery('');setPalette(true)}}><Search size={16}/><span>Search anything</span><kbd><Command size={11}/> K</kbd></button><button className="icon-btn" aria-label="Toggle theme" onClick={()=>void db.preferences.update('profile',{theme:isLight?'dark':'light'})}>{isLight?<Moon size={18}/>:<Sun size={18}/>}</button></div></header>
      <main id="main">
        {error&&<p className="form-error" role="alert">{error}</p>}
        {ready&&records?<Suspense fallback={<div className="empty" role="status">Loading workspace…</div>}><m.div key={location.pathname} initial={reduce?false:{y:4}} animate={{y:0}} transition={{duration:reduce?0:.17}}><Routes>
          <Route path="/" element={<Dashboard {...context} quick={()=>setQuick(true)}/>}/>
          {links.filter(link=>link[1]!=='/').map(([,path])=><Route key={path} path={path} element={<Modules key={path} {...context} path={path} edit={setDraft}/>}/>)}
          <Route path="*" element={<div className="panel"><h1>Page not found</h1><NavLink to="/">Return to Mission Control</NavLink></div>}/>
        </Routes>
        {!prefs.onboarded&&location.pathname==='/'&&<div className="onboarding-card panel"><ShieldCheck size={20}/><div><h2>Make LIFE OS yours</h2><p>Set up your profile and choose whether to keep the sample records.</p></div><button className="secondary" onClick={()=>setOnboarding(true)}>Set up workspace <ArrowUpRight size={15}/></button></div>}</m.div></Suspense>:!error&&<div className="empty" role="status">Opening local database…</div>}
      </main>
    </div>
    {palette&&<Modal title="Search workspace" close={()=>setPalette(false)}><input className="palette-input" aria-label="Find a page" autoFocus placeholder="Find a page…" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){const first=links.find(([label])=>label.toLowerCase().includes(query.toLowerCase().trim()));if(first){navigate(first[1]);setPalette(false)}}}}/><div className="palette-list">{links.filter(([label])=>label.toLowerCase().includes(query.toLowerCase().trim())).map(([label,path,Icon])=><button key={path} onClick={()=>{navigate(path);setPalette(false)}}><Icon size={17}/>{label}<ArrowUpRight size={15}/></button>)}</div></Modal>}
    {quick&&<Modal title="Quick add" close={()=>setQuick(false)}><div className="quick-grid">{quickKinds.map(type=><button className="secondary" key={type} onClick={()=>{setQuick(false);setDraft({type})}}><Plus size={16}/>{configs[type]?.name}</button>)}</div></Modal>}
    {draft&&<Suspense fallback={null}><Editor key={draft.entry?.id??draft.type} {...context} draft={draft} close={()=>setDraft(undefined)}/></Suspense>}
    {onboarding&&<Modal title="Set up your workspace" close={()=>setOnboarding(false)}><form className="form-grid" onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);void finish(String(data.get('name')).trim(),data.has('demo'))}}><label className="wide">Your name<input name="name" maxLength={80} placeholder="Name" autoFocus/></label><label className="wide checkbox"><input type="checkbox" name="demo" defaultChecked/> Keep the demo records</label><p className="muted wide">Your data stays in this browser. You can download a backup at any time.</p><button className="primary wide">Finish setup</button></form></Modal>}
  </div>
}
const WorkspaceRouter=document.documentElement.hasAttribute('data-standalone')?HashRouter:BrowserRouter
createRoot(document.getElementById('root')!).render(<WorkspaceRouter><LazyMotion features={domAnimation} strict><App/></LazyMotion></WorkspaceRouter>)
