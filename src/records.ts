import type {Entry} from './data'
export type Kind=Entry['type']
export interface Field {key:'date'|'amount'|'target'|'principal'|'annualRate'|'priority'|'repeat'|'parentGoal'|'learningGoal'|'financialGoal'|'category'|'notes'|'ref'|'to'|'status'|'time'|'end'; label:string; input?:'date'|'money'|'number'|'decimal'|'time'|'memo'|'reference'|'url'; options?:string[]; reference?:Kind; min?:number; max?:number; required?:boolean}
const date=(label='Date'):Field=>({key:'date',label,input:'date',required:true})
const amount=(label:string,input:'money'|'number'='money',min=0,max?:number):Field=>({key:'amount',label,input,min,max,required:true})
const target=(label:string,input:'money'|'number'='money'):Field=>({key:'target',label,input,min:1,required:true})
const category:Field={key:'category',label:'Category'}
const repeat:Field={key:'repeat',label:'Repeat',options:['','Weekly','Monthly']}
const notes:Field={key:'notes',label:'Notes',input:'memo'}
const status=(label:string,options:string[]):Field=>({key:'status',label,options})
const ref=(label:string,reference:Kind,required=false):Field=>({key:'ref',label,input:'reference',reference,required})
export const stages=['Idea','Planning','In progress','Testing','Completed']
export const configs:Partial<Record<Kind,{name:string;fields:Field[]}>>={
 account:{name:'Account',fields:[status('Account type',['Bank','Cash','Savings','Other']),amount('Opening balance','money',-Infinity),date('Opening date'),notes]},
 transaction:{name:'Transaction',fields:[status('Type',['Expense','Income','Transfer']),amount('Amount','money',0.00001),date(),ref('Account','account',true),{key:'to',label:'Destination account',input:'reference',reference:'account',required:true},repeat,category,notes]},
 budget:{name:'Budget',fields:[amount('Spending limit','money',0.00001),date('Budget month'),{...category,label:'Category (blank for overall budget)'},notes]},
 debt:{name:'Debt',fields:[amount('Installment amount','money',0.00001),target('Installments at start of tracking','number'),{key:'principal',label:'Principal at start of tracking (optional)',input:'money',min:0.00001},{key:'annualRate',label:'Annual interest rate % (optional)',input:'decimal',min:0,max:100},date('First payment date'),notes]},
 savings:{name:'Savings goal',fields:[amount('Opening savings'),target('Target amount'),date('Target date'),notes]},
 subject:{name:'Subject',fields:[category,notes]},
 topic:{name:'Topic',fields:[ref('Subject','subject',true),status('Status',['Planned','In progress','Completed']),{...category,label:'Chapter'},date('Revision date'),notes]},
 session:{name:'Study session',fields:[amount('Duration (minutes)','number',1),date(),ref('Subject','subject'),notes]},
 skill:{name:'Skill',fields:[{...category,label:'Language or category'},status('Status',['Planned','In progress','Completed']),date('Milestone date'),notes]},
 project:{name:'Project',fields:[status('Stage',stages),category,date('Deadline'),{...notes,label:'Notes and repository URL'}]},
 habit:{name:'Habit',fields:[status('Frequency',['Daily','Weekly','Custom','Archived']),category,notes]},
 goal:{name:'Life goal',fields:[amount('Progress (%)','number',0,100),status('Horizon',['Short-term','Monthly','Quarterly','Yearly','Long-term']),category,date('Target date'),{key:'learningGoal',label:'Linked subject',input:'reference',reference:'subject'},{key:'financialGoal',label:'Linked savings goal',input:'reference',reference:'savings'},{...notes,label:'Milestones and next steps'}]},
 journal:{name:'Journal entry',fields:[date(),status('Mood (optional)',['','Great','Good','Okay','Low']),{...category,label:'Tags'},{...notes,label:'Entry',required:true}]},
 task:{name:'Task',fields:[date(),{key:'time',label:'Start time',input:'time'},{key:'end',label:'End time',input:'time'},status('Status',['Open','Done']),{key:'priority',label:'Priority',options:['Normal','High','Low']},{key:'parentGoal',label:'Linked goal',input:'reference',reference:'goal'},repeat,category,notes]},
 payment:{name:'Payment',fields:[amount('Amount','money',0.00001),date(),ref('Debt','debt',true),notes]},
 milestone:{name:'Milestone',fields:[ref('Goal','goal',true),date('Target date'),status('Status',['Planned','In progress','Completed']),notes]},
 contribution:{name:'Contribution',fields:[amount('Amount','money',0.00001),date(),ref('Savings goal','savings',true),notes]}
}
