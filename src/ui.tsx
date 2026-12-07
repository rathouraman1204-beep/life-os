import {useEffect,useRef,type ReactNode} from 'react'
import {X} from 'lucide-react'
import type {Entry,Preferences} from './data'

export interface Context {records:Entry[]; profile:Preferences; day:string; readOnly?:boolean}
export function Modal({title,children,close}:{title:string;children:ReactNode;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const element=dialog.current;element?.showModal();return()=>element?.close()},[])
  return <dialog ref={dialog} onCancel={event=>{event.preventDefault();close()}} onClick={event=>{if(event.target===dialog.current)close()}}><div className="dialog-inner"><div className="card-head"><h2>{title}</h2><button type="button" className="icon-btn" aria-label="Close" onClick={close}><X size={18}/></button></div>{children}</div></dialog>
}
export function Progress({value,label}:{value:number;label:string}){
  const percent=Math.max(0,Math.min(100,Number.isFinite(value)?value:0))
  return <div className="progress" role="progressbar" aria-label={label} aria-valuenow={percent}><span style={{width:percent+'%'}}/></div>
}
export function Heading({title,detail,actions}:{title:string;detail?:string;actions?:ReactNode}){
  return <div className="page-heading"><div><h1>{title}</h1>{detail&&<p>{detail}</p>}</div>{actions&&<div className="actions">{actions}</div>}</div>
}
export function Empty({children}:{children:ReactNode}){return <div className="empty">{children}</div>}
export function duration(seconds:number){
  const minutes=Math.floor(seconds/60)
  return minutes>=60?Math.floor(minutes/60)+'h '+minutes%60+'m':minutes+'m'
}
