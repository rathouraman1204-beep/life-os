import { LayoutDashboard, Wallet, ArrowLeftRight, Landmark, PieChart, CreditCard, PiggyBank, ChartNoAxesCombined, Calculator, BookOpen, Timer, Code2, Kanban, Repeat2, Target, NotebookPen, ListTodo, CalendarDays, ClipboardList, Settings, Database } from 'lucide-react'
export const navigation = [
 {label:'OVERVIEW',links:[['Mission Control','/',LayoutDashboard]]},
 {label:'FINANCE',links:[['Financial Overview','/finance',Wallet],['Transactions','/transactions',ArrowLeftRight],['Accounts','/accounts',Landmark],['Budgets','/budgets',PieChart],['EMI & Debt','/debt',CreditCard],['Savings Goals','/savings',PiggyBank],['Financial Analytics','/analytics',ChartNoAxesCombined],['What-if Simulator','/simulator',Calculator]]},
 {label:'GROWTH',links:[['Learning Centre','/learning',BookOpen],['Study Timer','/timer',Timer],['Coding Tracker','/coding',Code2],['Projects','/projects',Kanban],['Habits','/habits',Repeat2],['Life Goals','/goals',Target],['Journal','/journal',NotebookPen]]},
 {label:'PLANNING',links:[['Daily Planner','/planner',ListTodo],['Calendar','/calendar',CalendarDays],['Weekly Review','/weekly',ClipboardList],['Monthly Review','/monthly',ClipboardList]]},
 {label:'SYSTEM',links:[['Settings','/settings',Settings],['Data & Backups','/data',Database]]}
] as const
export const links=navigation.flatMap(group=>[...group.links])
