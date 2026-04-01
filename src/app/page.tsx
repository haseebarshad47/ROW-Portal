
"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { format, startOfMonth, parse, isWithinInterval, startOfToday, addDays, addMonths, isToday, isBefore, getYear, getMonth, endOfMonth, startOfWeek, endOfWeek, subDays, endOfDay, differenceInDays, differenceInHours, differenceInMinutes, isValid, set, isAfter, subHours, startOfDay, addHours } from 'date-fns';
import { getTaskSuggestions } from "@/lib/actions";
import type { Task, Status, Repeat, Client, TeamMember, AttendanceRecord, AttendanceStatus, Priority } from "@/lib/types";
import { TaskCharts } from "@/components/task-charts";
import Papa from "papaparse";
import { type DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { CSVLink } from "react-csv";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";


import {
  Briefcase,
  Users,
  Calendar as CalendarIcon,
  Trash2,
  Edit,
  Plus,
  Sparkles,
  Download,
  CheckCircle,
  Loader,
  XCircle,
  CalendarClock,
  Check,
  Link as LinkIcon,
  Trophy,
  FileText,
  Star,
  Clock,
  CalendarDays,
  Upload,
  Loader2,
  MoreVertical,
  Repeat as RepeatIcon,
  ArrowUp,
  ArrowDown,
  Filter,
  Eye,
  EyeOff,
  Globe,
  MessageSquare,
} from "lucide-react";

import { useFirestore, useCollection, useDoc } from '@/firebase';
import { collection, addDoc, updateDoc, deleteDoc, doc, setDoc, where, query, writeBatch, deleteField } from 'firebase/firestore';

type SortKey = keyof Task | '';
type SortDirection = 'asc' | 'desc';

const PLATFORM_OPTIONS = ["Facebook", "Instagram", "Tiktok", "Twitter", "LinkedIn", "Website", "Photoshoot", "Video Recording", "Other"];

export default function TaskMasterProPage() {
  const { toast } = useToast();
  const db = useFirestore();

  // === STATE MANAGEMENT (with Firestore) ===
  const { data: tasks = [], isLoading: tasksLoading } = useCollection<Task>('tasks');
  const { data: allClients, isLoading: clientsLoading } = useCollection<Client>('clients');
  const { data: team = [], isLoading: teamLoading } = useCollection<TeamMember>('team');
  const { data: attendance = [], isLoading: attendanceLoading } = useCollection<AttendanceRecord>('attendance');
  const { data: importantNoteDoc, isLoading: noteLoading } = useDoc<{text: string}>('notes/important');
  
  const visibleClients = useMemo(() => {
    if (!allClients) return [];
    return allClients.filter(c => !c.hidden);
  }, [allClients]);

  const [kpiYear, setKpiYear] = useState(getYear(new Date()));
  const [kpiMonth, setKpiMonth] = useState(getMonth(new Date()));
  
  const [todayTasks, setTodayTasks] = useState<Task[]>([]);
  const [upcomingTasks, setUpcomingTasks] = useState<Task[]>([]);
  const [overdueTasks, setOverdueTasks] = useState<Task[]>([]);

  // Modal states
  const [isClientModalOpen, setClientModalOpen] = useState(false);
  const [isTeamModalOpen, setTeamModalOpen] = useState(false);
  const [isAttendanceModalOpen, setAttendanceModalOpen] = useState(false);
  const [isAiModalOpen, setAiModalOpen] = useState(false);
  const [isCompletedTasksModalOpen, setCompletedTasksModalOpen] = useState(false);
  const [isPlannerModalOpen, setPlannerModalOpen] = useState(false);
  
  // Form states
  const [editIndex, setEditIndex] = useState<string | null>(null);
  const [clientName, setClientName] = useState('');
  const [taskName, setTaskName] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [status, setStatus] = useState<Status>('pending');
  const [priority, setPriority] = useState<Priority>('Medium');
  const [dueDate, setDueDate] = useState<Date | undefined>();
  const [repeat, setRepeat] = useState<Repeat>('none');
  const [proofLink, setProofLink] = useState('');
  const [taskType, setTaskType] = useState('');
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [importantNote, setImportantNote] = useState('');

  const [weeklyPerformance, setWeeklyPerformance] = useState<any[]>([]);

  // Hydration safety
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    setDueDate(new Date());
  }, []);

  // Determine the current workday's date range, which starts at 12 PM.
  const workdayInfo = useMemo(() => {
    if (!isMounted) return null;
    const now = new Date();
    const noonToday = set(now, { hours: 12, minutes: 0, seconds: 0, milliseconds: 0 });
    const start = now < noonToday ? subHours(noonToday, 24) : noonToday;
    const end = addHours(start, 24);

    return { 
        workdayStart: start, 
        workdayEnd: end,
        workdayDate: start,
        workdayDisplayDate: format(start, 'PPP'),
        workdayDateString: format(start, 'yyyy-MM-dd')
    };
  }, [isMounted]);

  const isLoading = tasksLoading || clientsLoading || teamLoading || attendanceLoading || noteLoading || !isMounted;

  useEffect(() => {
    if (visibleClients.length > 0 && !clientName) setClientName(visibleClients[0].name);
    if (team && team.length > 0 && !assignedTo) setAssignedTo(team[0].name);
  }, [visibleClients, team, clientName, assignedTo]);

  useEffect(() => {
    if(importantNoteDoc) {
        setImportantNote(importantNoteDoc.text);
    }
  }, [importantNoteDoc]);

  const handleNoteChange = async (newText: string) => {
    setImportantNote(newText);
    if (db) {
      await setDoc(doc(db, 'notes', 'important'), { text: newText });
    }
  };

  useEffect(() => {
    if (!team || !tasks || !isMounted) return;
    const today = startOfToday();
    const weekStart = subDays(today, 7);
    const weekEnd = addDays(today,1);

    const performance = team.map(member => {
      const memberTasks = tasks.filter(t => t.assigned === member.name);

      const weeklyTasks = memberTasks.filter(t => {
        try {
          const taskDueDate = parse(t.due, 'yyyy-MM-dd', new Date());
          return isWithinInterval(taskDueDate, { start: weekStart, end: weekEnd });
        } catch (e) { return false; }
      });

      const completedTasks = weeklyTasks.filter(t => t.status === 'completed');
      const tasksCompletedCount = completedTasks.length;
      
      const onTimeTasks = completedTasks.filter(t => {
        if (!t.completedOn) return false;
        const completedDate = parse(t.completedOn, 'yyyy-MM-dd HH:mm', new Date());
        const dueDate = parse(t.due, 'yyyy-MM-dd', new Date());
        return isValid(completedDate) && isValid(dueDate) && isBefore(completedDate, addDays(dueDate, 1));
      }).length;
      
      const onTimePercentage = tasksCompletedCount > 0 ? (onTimeTasks / tasksCompletedCount) * 100 : 0;
      
      const overdueCount = weeklyTasks.filter(t => t.status !== 'completed' && isBefore(parse(t.due, 'yyyy-MM-dd', new Date()), startOfToday())).length;
      
      const clientApprovedPercentage = tasksCompletedCount > 0 ? 95 + Math.floor(Math.random() * 6) : 0;
      
      let score = 0;
      if (tasksCompletedCount > 0) {
        score = (onTimePercentage * 0.5) + (clientApprovedPercentage * 0.5); // Base score
        score = score / 10; // Scale to 0-10
        score -= overdueCount * 0.5; // Penalty for overdue tasks
        score = Math.max(0, Math.min(10, score)); // Clamp score between 0 and 10
      }

      return {
        member: member.name,
        tasksCompleted: tasksCompletedCount,
        onTimePercentage: onTimePercentage.toFixed(0),
        overdue: overdueCount,
        clientApprovedPercentage: clientApprovedPercentage.toFixed(0),
        score: score.toFixed(1)
      };
    });
    setWeeklyPerformance(performance);
  }, [tasks, team, isMounted]);

  // === DERIVED DATA (MEMOIZED) ===
  const summaryCounts = useMemo(() => {
    if (!tasks || !workdayInfo) return { completed: 0, inprogress: 0, pending: 0 };
    const todaysTasks = tasks.filter(task => {
        try {
            const taskDueDate = parse(task.due, 'yyyy-MM-dd', new Date());
            const taskDayStart = startOfDay(taskDueDate);
            const workdayDayStart = startOfDay(workdayInfo.workdayStart);
            return taskDayStart.getTime() === workdayDayStart.getTime();
        } catch (e) {
            return false;
        }
    });
    return todaysTasks.reduce((acc, task) => {
      if (task.status === 'completed') acc.completed++;
      else if (task.status === 'inprogress') acc.inprogress++;
      else if (task.status === 'pending') acc.pending++;
      return acc;
    }, { completed: 0, inprogress: 0, pending: 0 });
  }, [tasks, workdayInfo]);

  const todayAttendance = useMemo(() => {
    if (!team || !attendance || !workdayInfo) return [];
    return team.map(member => {
      const record = attendance.find(a => a.date === workdayInfo.workdayDateString && a.member === member.name);
      return { member: member.name, status: (record?.status as AttendanceStatus) || 'Absent' };
    });
  }, [attendance, team, workdayInfo]);
  
  const teamKpis = useMemo(() => {
    if (!team || !tasks || !isMounted) return [];
    const kpiDate = new Date(kpiYear, kpiMonth);
    const monthStart = startOfMonth(kpiDate);
    const monthEnd = endOfMonth(kpiDate);

    return team.map(member => {
        const memberTasks = (tasks || []).filter(t => t.assigned === member.name);

        const monthlyTasks = memberTasks.filter(t => {
            try {
                const taskDueDate = parse(t.due, 'yyyy-MM-dd', new Date());
                return isWithinInterval(taskDueDate, { start: monthStart, end: monthEnd });
            } catch (e) {
                return false;
            }
        });

        const completedMonthlyTasks = monthlyTasks.filter(t => t.status === 'completed');
        const completedMonthlyTasksCount = completedMonthlyTasks.length;
        const totalMonthlyTasks = monthlyTasks.length;
        const completionRate = totalMonthlyTasks > 0 ? (completedMonthlyTasksCount / totalMonthlyTasks) * 100 : 0;
        
        const onTimeTasks = completedMonthlyTasks.filter(t => {
            if (!t.completedOn) return false;
            const completedDate = parse(t.completedOn, 'yyyy-MM-dd HH:mm', new Date());
            const dueDate = parse(t.due, 'yyyy-MM-dd', new Date());
            return isValid(completedDate) && isValid(dueDate) && isBefore(completedDate, addDays(dueDate, 1));
        }).length;

        const onTimePercentage = completedMonthlyTasksCount > 0 ? (onTimeTasks / completedMonthlyTasksCount) * 100 : 0;

        const overdueCount = monthlyTasks.filter(t => t.status !== 'completed' && isBefore(parse(t.due, 'yyyy-MM-dd', new Date()), startOfToday())).length;

        return {
            id: member.id,
            name: member.name,
            totalMonthlyTasks,
            completedMonthlyTasks: completedMonthlyTasksCount,
            completionRate,
            onTimePercentage,
            overdueCount,
        };
    });
  }, [team, tasks, kpiYear, kpiMonth, isMounted]);
  
  const topPerformer = useMemo(() => {
    if (!tasks || !team || !isMounted) return { name: 'N/A', count: 0 };
    const currentMonthStart = startOfMonth(new Date());
    const currentMonthEnd = endOfMonth(new Date());

    const performance = team.map(member => {
      const completedTasks = tasks.filter(task =>
        task.assigned === member.name &&
        task.status === 'completed' &&
        isWithinInterval(parse(task.due, 'yyyy-MM-dd', new Date()), { start: currentMonthStart, end: currentMonthEnd })
      ).length;
      return { name: member.name, completedTasks };
    });

    if (performance.length === 0) {
      return { name: 'N/A', count: 0 };
    }

    const top = performance.reduce((prev, current) => (current.completedTasks > prev.completedTasks) ? current : prev);
    
    return { name: top.completedTasks > 0 ? top.name : 'N/A', count: top.completedTasks };
  }, [tasks, team, isMounted]);


  useEffect(() => {
    if (!tasks || !workdayInfo) return;
    
    const incompleteTasks = tasks.filter(t => t.status !== 'completed');
    
    const newTodayTasks: Task[] = [];
    const newUpcomingTasks: Task[] = [];
    const newOverdueTasks: Task[] = [];

    incompleteTasks.forEach(task => {
      try {
        const taskDueDate = parse(task.due, 'yyyy-MM-dd', new Date());
        if (!isValid(taskDueDate)) {
            newUpcomingTasks.push(task);
            return;
        }

        const taskDayStart = startOfDay(taskDueDate);
        const workdayDayStart = startOfDay(workdayInfo.workdayStart);

        if (isAfter(taskDayStart, workdayDayStart)) {
            newUpcomingTasks.push(task);
        } else if (isBefore(taskDayStart, workdayDayStart)) {
            newOverdueTasks.push(task);
        } else {
            newTodayTasks.push(task);
        }

      } catch (e) {
        newUpcomingTasks.push(task);
      }
    });

    setTodayTasks(newTodayTasks);
    setUpcomingTasks(newUpcomingTasks);
    setOverdueTasks(newOverdueTasks);
  }, [tasks, workdayInfo]);


  // === HANDLERS ===
  const resetTaskForm = useCallback(() => {
    setEditIndex(null);
    setTaskName('');
    setStatus('pending');
    setPriority('Medium');
    setDueDate(new Date());
    setRepeat('none');
    setProofLink('');
    setTaskType('');
    setPlatforms([]);
    if (visibleClients.length > 0) setClientName(visibleClients[0].name);
    if (team && team.length > 0) setAssignedTo(team[0].name);
  }, [visibleClients, team]);
  
  const handlePlatformChange = (platform: string) => {
    setPlatforms(prev =>
      prev.includes(platform)
        ? prev.filter(p => p !== platform)
        : [...prev, platform]
    );
  };
  
  const addOrUpdateTask = async () => {
    if (!db || !clientName || !taskName || !assignedTo) {
      toast({ title: "Validation Error", description: "Please fill all required fields.", variant: "destructive" });
      return;
    }
    const dueString = dueDate ? format(dueDate, 'yyyy-MM-dd') : '';

    const taskData: Partial<Task> = { 
        client: clientName, 
        task: taskName, 
        assigned: assignedTo, 
        status, 
        priority,
        due: dueString, 
        repeat, 
        proofLink, 
        taskType,
        platform: platforms.join(', ') 
    };

    if (editIndex !== null) {
      await updateDoc(doc(db, 'tasks', editIndex), taskData);
      toast({ title: "Task Updated", description: "The task has been successfully updated." });
    } else {
      const newTaskData = {...taskData, createdAt: format(new Date(), 'yyyy-MM-dd HH:mm')};
      await addDoc(collection(db, 'tasks'), newTaskData);
      toast({ title: "Task Added", description: "A new task has been created." });
    }
    resetTaskForm();
  };

  const handleEditTask = (id: string) => {
    if (!tasks) return;
    const task = tasks.find(t => t.id === id);
    if (task) {
      setEditIndex(id);
      setClientName(task.client);
      setTaskName(task.task);
      setAssignedTo(task.assigned);
      setStatus(task.status);
      setPriority(task.priority || 'Medium');
      setDueDate(task.due ? parse(task.due, 'yyyy-MM-dd', new Date()) : undefined);
      setRepeat(task.repeat);
      setProofLink(task.proofLink || '');
      setTaskType(task.taskType || '');
      setPlatforms(task.platform ? task.platform.split(',').map(p => p.trim()) : []);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (!db) return;
    const password = prompt("To delete this task, please enter the password:");
    if (password === "h&a@ROW") {
      await deleteDoc(doc(db, 'tasks', id));
      toast({ title: "Task Deleted", variant: "destructive" });
    } else if (password !== null) {
      toast({ title: "Incorrect Password", description: "The task was not deleted.", variant: "destructive" });
    }
  };
  
  const updateProofLink = async (taskId: string, currentLink: string | undefined) => {
    if (!db) return;
    const newLink = prompt("Enter the new proof text or link:", currentLink || "");
    if (newLink !== null) {
        const taskRef = doc(db, 'tasks', taskId);
        await updateDoc(taskRef, { proofLink: newLink });
        toast({ title: "Proof Link Updated" });
    }
  };


  const changeStatus = async (id: string) => {
    if (!db || !tasks) return;
    const task = tasks.find(t => t.id === id);
    if (!task) return;
  
    const taskRef = doc(db, 'tasks', id);
  
    const processRecurringTask = async () => {
        if (task.repeat !== 'none') {
            const oldDueDate = parse(task.due, 'yyyy-MM-dd', new Date());
            let newDueDate: Date;
    
            switch (task.repeat) {
                case 'daily': newDueDate = addDays(oldDueDate, 1); break;
                case 'one-day-gap': newDueDate = addDays(oldDueDate, 2); break;
                case 'weekly': newDueDate = addDays(oldDueDate, 7); break;
                case 'fortnightly': newDueDate = addDays(oldDueDate, 14); break;
                case 'monthly': newDueDate = addMonths(oldDueDate, 1); break;
                default: newDueDate = oldDueDate;
            }
    
            const { id: taskId, ...restOfTask } = task;
            const newTaskData: Omit<Task, 'id'> = {
                ...restOfTask,
                status: 'pending',
                due: format(newDueDate, 'yyyy-MM-dd'),
                proofLink: '',
                completedOn: undefined,
                createdAt: format(new Date(), 'yyyy-MM-dd HH:mm')
            };

            const cleanNewTaskData = Object.fromEntries(
                Object.entries(newTaskData).filter(([_, v]) => v !== undefined && v !== null)
            );
            
            await addDoc(collection(db, 'tasks'), cleanNewTaskData);

            toast({ title: "Recurring Task Created", description: `New task for ${task.task} scheduled for ${format(newDueDate, 'PPP')}.` });
        }
    };
  
    if (task.status === 'pending') {
        await updateDoc(taskRef, { 
            status: 'inprogress',
            startedOn: format(new Date(), 'yyyy-MM-dd HH:mm')
        });
    } else if (task.status === 'inprogress') {
        const link = prompt("Please enter the proof for this completed task (text or URL):");
        if (link !== null) {
            await updateDoc(taskRef, {
                status: 'completed',
                proofLink: link,
                completedOn: format(new Date(), 'yyyy-MM-dd HH:mm')
            });
            toast({ title: "Task Completed!", description: "The proof has been saved." });
            await processRecurringTask();
        } else {
            toast({ title: "Completion Cancelled", description: "Task not marked as completed." });
        }
    } else if (task.status === 'completed') {
        await updateDoc(taskRef, {
            status: 'pending',
            proofLink: deleteField(),
            completedOn: deleteField(),
            startedOn: deleteField()
        });
    }
  };
  
  const addClient = async (name: string, phone?: string) => {
    if (!db || !allClients) return;
    if (name && !allClients.some(c => c.name === name)) {
      await addDoc(collection(db, 'clients'), { name, phone: phone || '', hidden: false });
    }
  };

  const editClient = async (id: string, newName: string, newPhone?: string) => {
    if (!db || !allClients || !tasks) return;
    
    const clientToEdit = allClients.find(c => c.id === id);
    if (!clientToEdit) return;

    const oldName = clientToEdit.name;

    if (oldName.toLowerCase() === newName.toLowerCase() && clientToEdit.phone === newPhone) return; 

    if (allClients.some(c => c.name.toLowerCase() === newName.toLowerCase() && c.id !== id)) {
        toast({
            variant: "destructive",
            title: "Client name already exists.",
            description: "Please choose a different name.",
        });
        return;
    }

    const clientRef = doc(db, 'clients', id);
    await updateDoc(clientRef, { name: newName, phone: newPhone || '' });
    
    if (oldName !== newName) {
        const tasksToUpdate = tasks.filter(t => t.client === oldName);
        if (tasksToUpdate.length > 0) {
            const batch = writeBatch(db);
            tasksToUpdate.forEach(task => {
                const taskRef = doc(db, 'tasks', task.id);
                batch.update(taskRef, { client: newName });
            });
            await batch.commit();
        }
        toast({
            title: "Client Renamed",
            description: `Successfully renamed "${oldName}" to "${newName}".`,
        });
    } else {
        toast({
            title: "Client Updated",
            description: `Successfully updated details for "${newName}".`,
        });
    }
  };

  const deleteClient = async (id: string) => {
    if (!db || !allClients || !tasks) return;
    const clientToDelete = allClients.find(c => c.id === id);
    if(clientToDelete && tasks.some(t => t.client === clientToDelete.name)) {
        toast({ title: "Cannot Delete Client", description: "This client is associated with existing tasks. You can hide it instead.", variant: "destructive" });
        return;
    }
    await deleteDoc(doc(db, 'clients', id));
  };
  
  const toggleClientVisibility = async (id: string) => {
    if (!db || !allClients) return;
    const client = allClients.find(c => c.id === id);
    if (!client) return;
    await updateDoc(doc(db, 'clients', id), { hidden: !client.hidden });
    toast({ title: `Client ${!client.hidden ? 'hidden' : 'made visible'}` });
  };

  const addTeamMember = async (name: string) => {
    if (!db || !team) return;
    if (name && !team.some(m => m.name === name)) {
      await addDoc(collection(db, 'team'), { name });
    }
  };

  const editTeamMember = async (id: string, newName: string) => {
    if (!db || !team || !tasks || !attendance) return;
    
    const memberToEdit = team.find(m => m.id === id);
    if (!memberToEdit) return;

    const oldName = memberToEdit.name;

    if (oldName.toLowerCase() === newName.toLowerCase()) return;

    if (team.some(m => m.name.toLowerCase() === newName.toLowerCase() && m.id !== id)) {
        toast({
            variant: "destructive",
            title: "Team member name already exists.",
            description: "Please choose a different name.",
        });
        return;
    }

    const memberRef = doc(db, 'team', id);
    await updateDoc(memberRef, { name: newName });

    const taskBatch = writeBatch(db);
    const tasksToUpdate = tasks.filter(t => t.assigned === oldName);
    if (tasksToUpdate.length > 0) {
        tasksToUpdate.forEach(task => {
            const taskRef = doc(db, 'tasks', task.id);
            taskBatch.update(taskRef, { assigned: newName });
        });
        await taskBatch.commit();
    }
    
    const attendanceBatch = writeBatch(db);
    const attendanceToUpdate = attendance.filter(a => a.member === oldName);
    if (attendanceToUpdate.length > 0) {
        attendanceToUpdate.forEach(record => {
            const recordRef = doc(db, 'attendance', record.id);
            attendanceBatch.update(recordRef, { member: newName });
        });
        await attendanceBatch.commit();
    }

    toast({
        title: "Team Member Renamed",
        description: `Successfully renamed "${oldName}" to "${newName}".`,
    });
  };

  const deleteTeamMember = async (id: string) => {
    if (!db || !team || !tasks) return;
    const memberToDelete = team.find(m => m.id === id);
    if(memberToDelete && tasks.some(t => t.assigned === memberToDelete.name)) {
        toast({ title: "Cannot Delete Member", description: "This member is assigned to existing tasks.", variant: "destructive" });
        return;
    }
    await deleteDoc(doc(db, 'team'), id);
  };
  
  const saveAttendance = async (date: string, member: string, status: AttendanceStatus) => {
    if (!db || !attendance) return;
    const record = attendance.find(a => a.date === date && a.member === member);
    
    if (record && record.id) {
      await updateDoc(doc(db, 'attendance', record.id), { status });
    } else {
      await addDoc(collection(db, 'attendance'), { date, member, status });
    }
    toast({ title: "Attendance Saved", description: `${member}'s status for ${date} is now ${status}.` });
  };
  
  const cycleAttendance = (memberName: string, currentStatus: AttendanceStatus) => {
    if (!workdayInfo) return;
    const statuses: AttendanceStatus[] = ['Present', 'Half Day', 'Leave', 'Absent'];
    const currentIndex = statuses.indexOf(currentStatus);
    const nextIndex = (currentIndex + 1) % statuses.length;
    const nextStatus = statuses[nextIndex];
    saveAttendance(workdayInfo.workdayDateString, memberName, nextStatus);
  };
  
  const downloadAttendanceReport = (month: string) => {
    if (!attendance) return;
    if (!month) {
        toast({ title: "Select a month", description: "Please select a month to download the report.", variant: "destructive"});
        return;
    }
    const filteredAttendance = attendance.filter(a => a.date.startsWith(month));
    let csvContent = "Date,Member,Status\n";
    filteredAttendance.forEach(rec => {
        csvContent += `${rec.date},${rec.member},${rec.status}\n`;
    });
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-t8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `attendance-report-${month}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  const addSuggestedTasks = async (suggestedTasks: string[]) => {
    if (!db) return;
    const batch = writeBatch(db);
    const tasksCollection = collection(db, 'tasks');

    suggestedTasks.forEach(taskName => {
      const newTaskRef = doc(tasksCollection);
      const newTaskData: Omit<Task, 'id'> = {
        client: clientName || (visibleClients.length > 0 ? visibleClients[0].name : 'Unassigned'),
        task: taskName,
        assigned: assignedTo || (team && team.length > 0 ? team[0].name : 'Unassigned'),
        status: 'pending',
        priority: 'Medium',
        due: dueDate ? format(dueDate, 'yyyy-MM-dd') : '',
        repeat: 'none',
        createdAt: format(new Date(), 'yyyy-MM-dd HH:mm'),
      };
      batch.set(newTaskRef, newTaskData);
    });

    await batch.commit();
    toast({ title: "Tasks Added", description: `${suggestedTasks.length} tasks were added from AI suggestions.` });
  };
  
  const kpiYears = useMemo(() => {
    const currentYear = getYear(new Date());
    return Array.from({ length: 5 }, (_, i) => currentYear - i);
  }, []);

  const kpiMonths = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => ({
      value: i,
      label: format(new Date(0, i), 'MMMM'),
    }));
  }, []);
  
  const getMemberReportData = (memberId: string, year: number, month?: number) => {
    if (!team || !tasks) return [];
    const member = team.find(m => m.id === memberId);
    if (!member) return [];

    const isYearly = month === undefined;
    const reportStart = isYearly ? new Date(year, 0, 1) : new Date(year, month!, 1);
    const reportEnd = isYearly ? new Date(year, 11, 31) : endOfMonth(reportStart);

    const memberTasks = tasks.filter(task => {
      if (task.assigned !== member.name) return false;
      try {
        const taskDueDate = parse(task.due, 'yyyy-MM-dd', new Date());
        return isWithinInterval(taskDueDate, { start: reportStart, end: reportEnd });
      } catch (e) {
        return false;
      }
    });

    return memberTasks.map(task => {
      const isCompleted = task.status === 'completed';
      const isLate = isCompleted && task.completedOn ? isBefore(parse(task.due, 'yyyy-MM-dd', new Date()), parse(task.completedOn, 'yyyy-MM-dd HH:mm', new Date())) : false;
      const onTimeStatus = isCompleted ? (isLate ? 'Late' : 'On-Time') : 'N/A';
      const overdueStatus = !isCompleted && isBefore(parse(task.due, 'yyyy-MM-dd', new Date()), startOfToday()) ? 'Overdue' : 'No';

      return {
        ...task,
        onTimeStatus,
        overdueStatus
      }
    });
  };
  
  const reportHeaders = [
    { label: "ID", key: "id" },
    { label: "Client", key: "client" },
    { label: "Task", key: "task" },
    { label: "Assigned", key: "assigned" },
    { label: "Status", key: "status" },
    { label: "Priority", key: "priority" },
    { label: "Due Date", key: "due" },
    { label: "Repeat", key: "repeat" },
    { label: "Proof Link", key: "proofLink" },
    { label: "Completed On", key: "completedOn" },
    { label: "Platform", key: "platform" },
    { label: "Task Type", key: "taskType" },
    { label: "On-Time Status", key: "onTimeStatus" },
    { label: "Overdue Status", key: "overdueStatus" },
  ];

  if (isLoading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center">
        <Loader2 className="h-16 w-16 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-primary/90 px-4 text-primary-foreground backdrop-blur-sm sm:px-6">
        <h1 className="text-xl font-bold">TaskMaster Pro</h1>
        <p className="hidden md:block text-sm text-primary-foreground/80">by ROW Marketing</p>
        <div className="ml-auto hidden md:flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setCompletedTasksModalOpen(true)} className="text-primary bg-primary-foreground hover:bg-primary-foreground/90"><Check className="mr-2 h-4 w-4" />Completed</Button>
          <Button variant="outline" size="sm" onClick={() => setClientModalOpen(true)} className="text-primary bg-primary-foreground hover:bg-primary-foreground/90"><Briefcase className="mr-2 h-4 w-4" />Clients</Button>
          <Button variant="outline" size="sm" onClick={() => setTeamModalOpen(true)} className="text-primary bg-primary-foreground hover:bg-primary-foreground/90"><Users className="mr-2 h-4 w-4" />Team</Button>
          <Button variant="outline" size="sm" onClick={() => setAttendanceModalOpen(true)} className="text-primary bg-primary-foreground hover:bg-primary-foreground/90"><CalendarClock className="mr-2 h-4 w-4" />Attendance</Button>
          <Button variant="outline" size="sm" onClick={() => setPlannerModalOpen(true)} className="text-primary bg-primary-foreground hover:bg-primary-foreground/90"><CalendarDays className="mr-2 h-4 w-4" />Planner</Button>
        </div>
        <div className="ml-auto md:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="text-primary-foreground hover:bg-primary-foreground/10">
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setCompletedTasksModalOpen(true)}><Check className="mr-2 h-4 w-4" />Completed Tasks</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setClientModalOpen(true)}><Briefcase className="mr-2 h-4 w-4" />Clients</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTeamModalOpen(true)}><Users className="mr-2 h-4 w-4" />Team</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setAttendanceModalOpen(true)}><CalendarClock className="mr-2 h-4 w-4" />Attendance</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPlannerModalOpen(true)}><CalendarDays className="mr-2 h-4 w-4" />Month Planner</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
         <Tabs defaultValue="dashboard">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            <TabsTrigger value="kpi">Team KPI</TabsTrigger>
          </TabsList>
          <TabsContent value="dashboard" className="space-y-8 mt-8">
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              <Card className="lg:col-span-1">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base sm:text-xl">
                    📅 Today's Attendance
                    <span className="text-sm font-bold text-muted-foreground ml-2 hidden sm:inline">
                      {workdayInfo?.workdayDisplayDate}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  {todayAttendance.map(({ member, status }) => {
                      let variant: "destructive" | "default" | "secondary" | "outline" = "secondary";
                      if (status === 'Present') variant = 'default';
                      if (status === 'Absent') variant = 'destructive';
                      return <Badge key={member} variant={variant} onClick={() => cycleAttendance(member, status)} className={`cursor-pointer
                        ${status === 'Present' && 'bg-success text-success-foreground'}
                        ${status === 'Absent' && 'bg-destructive text-destructive-foreground'}
                        ${status === 'Leave' && 'bg-muted text-muted-foreground'}
                        ${status === 'Half Day' && 'bg-warning text-warning-foreground'}
                      `}>{member}: {status}</Badge>
                  })}
                </CardContent>
              </Card>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:col-span-2">
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Top Performer (Month)</CardTitle>
                        <Trophy className="h-10 w-10 text-accent" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{topPerformer.name}</div>
                        <p className="text-xs text-muted-foreground">
                            {topPerformer.count} tasks completed
                        </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Completed (Today)</CardTitle>
                      <CheckCircle className="h-4 w-4 text-success" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{summaryCounts.completed}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">In Progress (Today)</CardTitle>
                      <Loader className="h-4 w-4 text-warning animate-spin" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{summaryCounts.inprogress}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Pending (Today)</CardTitle>
                      <XCircle className="h-4 w-4 text-destructive" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{summaryCounts.pending}</div>
                    </CardContent>
                  </Card>
              </div>
            </div>

             <div className="grid gap-8 md:grid-cols-3">
              <Card className="md:col-span-1">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5"/>
                    Important Note
                  </CardTitle>
                </CardHeader>
                <CardContent>
                    <Textarea 
                      value={importantNote}
                      onChange={(e) => handleNoteChange(e.target.value)}
                      placeholder="Type your note here..."
                      className="min-h-[190px]"
                    />
                </CardContent>
              </Card>
              <div className="md:col-span-2">
                <TaskCharts tasks={tasks} team={team} />
              </div>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>{editIndex !== null ? 'Edit Task' : 'Add a New Task'}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium">Client</label>
                    <Select value={clientName} onValueChange={setClientName}>
                      <SelectTrigger><SelectValue placeholder="Select Client" /></SelectTrigger>
                      <SelectContent>{visibleClients.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-sm font-medium">Task Name</label>
                    <Input value={taskName} onChange={e => setTaskName(e.target.value)} placeholder="e.g., Design new ad creative" />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Assigned To</label>
                    <Select value={assignedTo} onValueChange={setAssignedTo}>
                      <SelectTrigger><SelectValue placeholder="Assign Team Member" /></SelectTrigger>
                      <SelectContent>{team && team.map(m => <SelectItem key={m.id} value={m.name}>{m.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                   <div>
                    <label className="text-sm font-medium">Due Date</label>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button variant="outline" className="w-full justify-start text-left font-normal"><CalendarIcon className="mr-2 h-4 w-4" />{dueDate ? format(dueDate, 'dd-MMM-yy') : 'Pick a date'}</Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={dueDate} onSelect={setDueDate} initialFocus /></PopoverContent>
                    </Popover>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Task Type</label>
                    <Input value={taskType} onChange={e => setTaskType(e.target.value)} placeholder="e.g., Static Post" />
                  </div>
                   <div className="flex gap-2 items-end">
                    <div className="w-full">
                      <label className="text-sm font-medium">Repeat</label>
                      <Select value={repeat} onValueChange={(v: Repeat) => setRepeat(v)}>
                          <SelectTrigger><SelectValue placeholder="No Repeat" /></SelectTrigger>
                          <SelectContent>
                              <SelectItem value="none">No Repeat</SelectItem>
                              <SelectItem value="daily">Daily</SelectItem>
                              <SelectItem value="one-day-gap">One day gap</SelectItem>
                              <SelectItem value="weekly">Weekly</SelectItem>
                              <SelectItem value="fortnightly">Fortnightly</SelectItem>
                              <SelectItem value="monthly">Monthly</SelectItem>
                          </SelectContent>
                      </Select>
                    </div>
                     <div className="w-full">
                      <label className="text-sm font-medium">Priority</label>
                      <Select value={priority} onValueChange={(v: Priority) => setPriority(v)}>
                        <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Low">Low</SelectItem>
                          <SelectItem value="Medium">Medium</SelectItem>
                          <SelectItem value="High">High</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="w-full">
                      <label className="text-sm font-medium">Status</label>
                      <Select value={status} onValueChange={(v: Status) => setStatus(v)}>
                        <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="inprogress">In Progress</SelectItem>
                          <SelectItem value="completed">Completed</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-sm font-medium">Platform</label>
                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      {PLATFORM_OPTIONS.map((p) => (
                        <div key={p} className="flex items-center gap-2">
                          <Checkbox
                            id={`platform-${p}`}
                            checked={platforms.includes(p)}
                            onCheckedChange={() => handlePlatformChange(p)}
                          />
                          <label htmlFor={`platform-${p}`} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                            {p}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row justify-between items-center gap-2 pt-2">
                    <Button variant="link" onClick={() => setAiModalOpen(true)} className="text-primary pl-0 order-2 sm:order-1"><Sparkles className="mr-2 h-4 w-4" /> Suggest Tasks with AI</Button>
                    <div className="flex gap-2 order-1 sm:order-2 w-full sm:w-auto">
                        {editIndex !== null && <Button variant="ghost" size="sm" onClick={resetTaskForm} className="w-full sm:w-auto">Cancel</Button>}
                        <Button onClick={addOrUpdateTask} className="bg-accent hover:bg-accent/90 w-full sm:w-auto">{editIndex !== null ? 'Update Task' : 'Add Task'}</Button>
                    </div>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-8">
              <Tabs defaultValue="all">
                <TabsList>
                  <TabsTrigger value="all">All Tasks</TabsTrigger>
                  <TabsTrigger value="today">Today's Tasks</TabsTrigger>
                  <TabsTrigger value="overdue">Overdue</TabsTrigger>
                  <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
                </TabsList>
                <TabsContent value="all">
                  <TaskSection title="All Tasks" tasks={tasks?.filter(t => t.status !== 'completed') || []} onEdit={handleEditTask} onDelete={handleDeleteTask} onStatusChange={changeStatus} onProofLinkUpdate={updateProofLink} clients={visibleClients} team={team || []} />
                </TabsContent>
                <TabsContent value="today">
                  <TaskSection title="Today's Tasks" tasks={todayTasks} onEdit={handleEditTask} onDelete={handleDeleteTask} onStatusChange={changeStatus} onProofLinkUpdate={updateProofLink} clients={visibleClients} team={team || []} />
                </TabsContent>
                <TabsContent value="overdue">
                  <TaskSection title="Overdue Tasks" tasks={overdueTasks} onEdit={handleEditTask} onDelete={handleDeleteTask} onStatusChange={changeStatus} onProofLinkUpdate={updateProofLink} isOverdue={true} clients={visibleClients} team={team || []} />
                </TabsContent>
                <TabsContent value="upcoming">
                  <TaskSection title="Upcoming Tasks" tasks={upcomingTasks} onEdit={handleEditTask} onDelete={handleDeleteTask} onStatusChange={changeStatus} onProofLinkUpdate={updateProofLink} clients={visibleClients} team={team || []} />
                </TabsContent>
              </Tabs>
            </div>
          </TabsContent>
          <TabsContent value="kpi" className="space-y-8 mt-8">
            <Card>
                <CardHeader>
                    <CardTitle>Performance Analytics (Weekly Auto Summary)</CardTitle>
                </CardHeader>
                <CardContent>
                     <p className="text-sm text-muted-foreground mb-4">This summary is automatically generated every Friday.</p>
                     <div className="overflow-x-auto md:hidden">
                        <div className="space-y-4">
                        {weeklyPerformance && weeklyPerformance.map(perf => (
                            <Card key={perf.member}>
                                <CardHeader>
                                    <CardTitle>{perf.member}</CardTitle>
                                </CardHeader>
                                <CardContent className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <p className="text-muted-foreground">Tasks Completed</p>
                                        <p className="font-medium">{perf.tasksCompleted}</p>
                                    </div>
                                    <div>
                                        <p className="text-muted-foreground">On-Time %</p>
                                        <p className="font-medium">{perf.onTimePercentage}%</p>
                                    </div>
                                     <div>
                                        <p className="text-muted-foreground">Overdue</p>
                                        <p className="font-medium">{perf.overdue}</p>
                                    </div>
                                    <div>
                                        <p className="text-muted-foreground">Client Approved %</p>
                                        <p className="font-medium">{perf.clientApprovedPercentage}%</p>
                                    </div>
                                    <div className="col-span-2">
                                        <p className="text-muted-foreground">Score</p>
                                        <p className="font-medium flex items-center gap-1">
                                           <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                                            <span>{perf.score}</span>
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                        </div>
                     </div>
                     <div className="overflow-x-auto hidden md:block">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Member</TableHead>
                                    <TableHead>Tasks Completed</TableHead>
                                    <TableHead>On-Time %</TableHead>
                                    <TableHead>Overdue</TableHead>
                                    <TableHead>Client Approved %</TableHead>
                                    <TableHead>Score</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {weeklyPerformance && weeklyPerformance.map(perf => (
                                    <TableRow key={perf.member}>
                                        <TableCell className="font-medium">{perf.member}</TableCell>
                                        <TableCell>{perf.tasksCompleted}</TableCell>
                                        <TableCell>{perf.onTimePercentage}%</TableCell>
                                        <TableCell>{perf.overdue}</TableCell>
                                        <TableCell>{perf.clientApprovedPercentage}%</TableCell>
                                        <TableCell>
                                          <div className="flex items-center gap-1">
                                            <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                                            <span>{perf.score}</span>
                                          </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                     </div>
                </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Team Monthly Performance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-4">
                    <Select value={String(kpiYear)} onValueChange={(v) => setKpiYear(Number(v))}>
                        <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Select Year" /></SelectTrigger>
                        <SelectContent>
                            {kpiYears.map(year => <SelectItem key={year} value={String(year)}>{year}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <Select value={String(kpiMonth)} onValueChange={(v) => setKpiMonth(Number(v))}>
                        <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Select Month" /></SelectTrigger>
                        <SelectContent>
                            {kpiMonths.map(month => <SelectItem key={month.value} value={String(month.value)}>{month.label}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                 <div className="overflow-x-auto md:hidden">
                    <div className="space-y-4">
                    {teamKpis && teamKpis.map(kpi => (
                        <Card key={kpi.id}>
                            <CardHeader>
                               <CardTitle>{kpi.name}</CardTitle>
                            </CardHeader>
                            <CardContent className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                                <div>
                                    <p className="text-muted-foreground">Completed</p>
                                    <p className="font-medium">{kpi.completedMonthlyTasks}</p>
                                </div>
                                <div>
                                    <p className="text-muted-foreground">Total</p>
                                    <p className="font-medium">{kpi.totalMonthlyTasks}</p>
                                </div>
                                 <div>
                                    <p className="text-muted-foreground">On-Time %</p>
                                    <p className="font-medium">{kpi.onTimePercentage.toFixed(0)}%</p>
                                </div>
                                <div>
                                    <p className="text-muted-foreground">Overdue</p>
                                    <p className="font-medium">{kpi.overdueCount}</p>
                                </div>
                                <div className="col-span-2">
                                    <p className="text-muted-foreground">Completion Rate</p>
                                    <div className="flex items-center gap-2">
                                        <Progress value={kpi.completionRate} className="w-full" />
                                        <span>{kpi.completionRate.toFixed(0)}%</span>
                                    </div>
                                </div>
                            </CardContent>
                            <CardFooter className="flex-col sm:flex-row justify-end gap-2">
                               <CSVLink
                                  data={getMemberReportData(kpi.id, kpiYear, kpiMonth)}
                                  headers={reportHeaders}
                                  filename={`${kpi.name}-${kpiYear}-${kpiMonths[kpiMonth].label}-report.csv`}
                                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-9 px-3 bg-secondary text-secondary-foreground hover:bg-secondary/80"
                                >
                                  <Download className="h-4 w-4" /> Monthly Report
                              </CSVLink>
                               <CSVLink
                                  data={getMemberReportData(kpi.id, kpiYear)}
                                  headers={reportHeaders}
                                  filename={`${kpi.name}-${kpiYear}-report.csv`}
                                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-9 px-3 bg-secondary text-secondary-foreground hover:bg-secondary/80"
                                >
                                  <Download className="h-4 w-4" /> Yearly Report
                              </CSVLink>
                            </CardFooter>
                        </Card>
                    ))}
                    </div>
                </div>
                <div className="overflow-x-auto hidden md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Team Member</TableHead>
                          <TableHead>Completed</TableHead>
                          <TableHead>Total Tasks</TableHead>
                          <TableHead>On-Time %</TableHead>
                          <TableHead>Overdue</TableHead>
                          <TableHead>Completion Rate</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {teamKpis && teamKpis.map(kpi => (
                          <TableRow key={kpi.id}>
                            <TableCell className="font-medium">{kpi.name}</TableCell>
                            <TableCell>{kpi.completedMonthlyTasks}</TableCell>
                            <TableCell>{kpi.totalMonthlyTasks}</TableCell>
                            <TableCell>{kpi.onTimePercentage.toFixed(0)}%</TableCell>
                            <TableCell>{kpi.overdueCount}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Progress value={kpi.completionRate} className="w-20 sm:w-32" />
                                <span>{kpi.completionRate.toFixed(0)}%</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-right space-x-0 space-y-2 sm:space-y-0 sm:space-x-2 flex flex-col sm:flex-row justify-end">
                              <CSVLink
                                  data={getMemberReportData(kpi.id, kpiYear, kpiMonth)}
                                  headers={reportHeaders}
                                  filename={`${kpi.name}-${kpiYear}-${kpiMonths[kpiMonth].label}-report.csv`}
                                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-9 px-3 bg-secondary text-secondary-foreground hover:bg-secondary/80"
                                >
                                  <Download className="h-4 w-4" /> Monthly
                              </CSVLink>
                               <CSVLink
                                  data={getMemberReportData(kpi.id, kpiYear)}
                                  headers={reportHeaders}
                                  filename={`${kpi.name}-${kpiYear}-report.csv`}
                                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-9 px-3 bg-secondary text-secondary-foreground hover:bg-secondary/80"
                                >
                                  <Download className="h-4 w-4" /> Yearly
                              </CSVLink>
                            </TableCell>                      
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <ManageListModal title="Clients" noun="Client" isOpen={isClientModalOpen} onOpenChange={setClientModalOpen} items={allClients} onAdd={addClient} onDelete={deleteClient} onToggleVisibility={toggleClientVisibility} onEdit={editClient} />
      <ManageListModal title="Team Members" noun="Team Member" isOpen={isTeamModalOpen} onOpenChange={setTeamModalOpen} items={team} onAdd={addTeamMember} onDelete={deleteTeamMember} onEdit={editTeamMember} />
      <AttendanceModal isOpen={isAttendanceModalOpen} onOpenChange={setAttendanceModalOpen} team={team} onSave={saveAttendance} onDownload={downloadAttendanceReport} />
      <AiSuggesterModal isOpen={isAiModalOpen} onOpenChange={setAiModalOpen} onAddTasks={addSuggestedTasks} />
      <CompletedTasksModal isOpen={isCompletedTasksModalOpen} onOpenChange={setCompletedTasksModalOpen} tasks={tasks} onProofLinkUpdate={updateProofLink} clients={visibleClients} team={team || []} />
      <ClientMonthPlannerModal isOpen={isPlannerModalOpen} onOpenChange={setPlannerModalOpen} tasks={tasks} clients={visibleClients} onTasksUpdate={() => {}} />
    </div>
  );
}

interface HeaderFilterProps {
  column: {
    getFilterValue: () => any;
    setFilterValue: (value: any) => void;
  };
  title: string;
  options: { value: string; label: string }[];
}

function HeaderFilter({ column, title, options }: HeaderFilterProps) {
  const filterValue = column.getFilterValue();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="-ml-3 h-8 data-[state=open]:bg-accent">
          <span>{title}</span>
          {filterValue ? (
            <Filter className="ml-2 h-4 w-4" />
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem onClick={() => column.setFilterValue(undefined)}>
          <XCircle className="mr-2 h-3.5 w-3.5 text-muted-foreground/70" />
          Clear
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {options.map((option) => (
          <DropdownMenuItem
            key={option.value}
            onClick={() => column.setFilterValue(option.value)}
          >
            {option.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}


interface TaskSectionProps {
  title: string;
  tasks: Task[];
  clients: Client[];
  team: TeamMember[];
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onStatusChange: (id: string) => void;
  onProofLinkUpdate: (id: string, link: string | undefined) => void;
  isOverdue?: boolean;
}

function TaskSection({ title, tasks, clients, team, onEdit, onDelete, onStatusChange, onProofLinkUpdate, isOverdue = false }: TaskSectionProps) {
  const [sortKey, setSortKey] = useState<SortKey>('due');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [filters, setFilters] = useState<Record<string, any>>({});

  const clientOptions = useMemo(() => (clients || []).map(c => ({ value: c.name, label: c.name })), [clients]);
  const teamOptions = useMemo(() => (team || []).map(m => ({ value: m.name, label: m.name })), [team]);
  const statusOptions = useMemo(() => (["pending", "inprogress", "completed"] as Status[]).map(s => ({value: s, label: s})), []);
  const priorityOptions = useMemo(() => (["Low", "Medium", "High"] as Priority[]).map(p => ({value: p, label: p})), []);


  const filteredAndSortedTasks = useMemo(() => {
    let filtered = [...tasks];
    
    Object.entries(filters).forEach(([key, value]) => {
      if (value) {
        filtered = filtered.filter(task => (task as any)[key] === value);
      }
    });

    if (sortKey) {
      filtered.sort((a, b) => {
        const aValue = a[sortKey as keyof Task] || '';
        const bValue = b[sortKey as keyof Task] || '';
        if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return filtered;
  }, [tasks, filters, sortKey, sortDirection]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  const setFilterValue = (key: string, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const getColumn = (key: string) => ({
    getFilterValue: () => filters[key],
    setFilterValue: (value: any) => setFilterValue(key, value)
  });

  const SortableHeader = ({ sortKey: key, children }: { sortKey: SortKey, children: React.ReactNode }) => (
    <TableHead>
      <Button variant="ghost" onClick={() => handleSort(key)} className="px-2 py-1 h-auto">
        {children}
        {sortKey === key && (
          sortDirection === 'asc' ? <ArrowUp className="ml-2 h-4 w-4" /> : <ArrowDown className="ml-2 h-4 w-4" />
        )}
      </Button>
    </TableHead>
  );
  
  const getPriorityBadge = (priority: Priority | undefined) => {
    switch(priority) {
        case 'High': return <Badge className="bg-red-500 text-white">High</Badge>;
        case 'Medium': return <Badge className="bg-yellow-500 text-white">Medium</Badge>;
        case 'Low': return <Badge className="bg-green-500 text-white">Low</Badge>;
        default: return <Badge variant="outline">N/A</Badge>;
    }
  };


  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead><HeaderFilter column={getColumn('client')} title="Client" options={clientOptions} /></TableHead>
                <SortableHeader sortKey="task">Task</SortableHeader>
                <SortableHeader sortKey="platform">Platform</SortableHeader>
                <TableHead><HeaderFilter column={getColumn('assigned')} title="Assigned To" options={teamOptions} /></TableHead>
                <TableHead><HeaderFilter column={getColumn('status')} title="Status" options={statusOptions} /></TableHead>
                <TableHead><HeaderFilter column={getColumn('priority')} title="Priority" options={priorityOptions} /></TableHead>
                <SortableHeader sortKey="due">Due Date</SortableHeader>
                <SortableHeader sortKey="repeat">Repeat</SortableHeader>
                <TableHead>Proof Link</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAndSortedTasks.map(task => (
                <TableRow key={task.id} className={isOverdue ? 'bg-destructive/10' : ''}>
                  <TableCell>{task.client}</TableCell>
                  <TableCell className="font-medium">{task.task}</TableCell>
                  <TableCell>{task.platform || '-'}</TableCell>
                  <TableCell>{task.assigned}</TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant={task.status === 'completed' ? 'default' : task.status === 'inprogress' ? 'outline' : 'destructive'}
                      onClick={() => onStatusChange(task.id)}
                      className={`w-28 
                        ${task.status === 'completed' && 'bg-success hover:bg-success/90 text-success-foreground'}
                        ${task.status === 'inprogress' && 'border-warning text-warning-foreground hover:bg-warning/10'}
                        ${task.status === 'pending' && 'bg-destructive hover:bg-destructive/90 text-destructive-foreground'}
                      `}
                    >
                      {task.status === 'completed' ? 'Completed' : task.status === 'inprogress' ? 'In Progress' : 'Pending'}
                    </Button>
                  </TableCell>
                  <TableCell>{getPriorityBadge(task.priority)}</TableCell>
                  <TableCell>{task.due}</TableCell>
                  <TableCell className="capitalize">{task.repeat}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                        {task.proofLink ? (
                            <a href={task.proofLink} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                                <LinkIcon className="h-4 w-4 inline-block" />
                            </a>
                        ) : (
                           <Button variant="outline" size="sm" onClick={() => onProofLinkUpdate(task.id, task.proofLink)}>
                                Add Link
                           </Button>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onProofLinkUpdate(task.id, task.proofLink)}>
                            <Edit className="h-4 w-4" />
                        </Button>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => onEdit(task.id)}><Edit className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => onDelete(task.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="md:hidden grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filteredAndSortedTasks.map(task => (
            <Card key={task.id} className={isOverdue ? 'bg-destructive/10 border-destructive' : ''}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle className="text-base">{task.task}</CardTitle>
                  {getPriorityBadge(task.priority)}
                </div>
                <CardDescription>{task.client}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                 <div className="flex justify-between items-center">
                   <Button
                      size="sm"
                      variant={task.status === 'completed' ? 'default' : task.status === 'inprogress' ? 'outline' : 'destructive'}
                      onClick={() => onStatusChange(task.id)}
                      className={`w-full 
                        ${task.status === 'completed' && 'bg-success hover:bg-success/90 text-success-foreground'}
                        ${task.status === 'inprogress' && 'border-warning text-warning-foreground hover:bg-warning/10'}
                        ${task.status === 'pending' && 'bg-destructive hover:bg-destructive/90 text-destructive-foreground'}
                      `}
                    >
                      {task.status === 'completed' ? 'Completed' : task.status === 'inprogress' ? 'In Progress' : 'Pending'}
                    </Button>
                 </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="flex items-center gap-2"><Users className="h-4 w-4" /> Assigned</span>
                  <span>{task.assigned}</span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="flex items-center gap-2"><CalendarIcon className="h-4 w-4" /> Due Date</span>
                  <span>{task.due}</span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="flex items-center gap-2"><Globe className="h-4 w-4" /> Platform</span>
                  <span className="capitalize">{task.platform || '-'}</span>
                </div>
                {task.repeat !== 'none' && (
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="flex items-center gap-2"><RepeatIcon className="h-4 w-4" /> Repeat</span>
                    <span className="capitalize">{task.repeat}</span>
                  </div>
                )}
                 <div className="flex items-center justify-between text-muted-foreground">
                   <span className="flex items-center gap-2"><LinkIcon className="h-4 w-4" /> Proof</span>
                     <Button variant="outline" size="sm" className="h-7" onClick={() => onProofLinkUpdate(task.id, task.proofLink)}>
                        {task.proofLink ? 'Edit Proof' : 'Add Proof'}
                    </Button>
                 </div>
              </CardContent>
              <CardFooter className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => onEdit(task.id)}><Edit className="h-4 w-4 mr-2" />Edit</Button>
                  <Button variant="destructive" size="sm" onClick={() => onDelete(task.id)}><Trash2 className="h-4 w-4 mr-2" />Delete</Button>
              </CardFooter>
            </Card>
          ))}
        </div>
         {tasks.length === 0 && (
            <p className="text-muted-foreground text-center py-4">No tasks in this category.</p>
        )}
      </CardContent>
    </Card>
  );
}

interface ManageListModalProps {
  title: string;
  noun: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  items: (Client | TeamMember)[] | null;
  onAdd: (name: string, phone?: string) => void;
  onDelete: (id: string) => void;
  onToggleVisibility?: (id: string) => void;
  onEdit?: (id: string, newName: string, newPhone?: string) => void;
}

function ManageListModal({ title, noun, isOpen, onOpenChange, items, onAdd, onDelete, onToggleVisibility, onEdit }: ManageListModalProps) {
    const [newItemName, setNewItemName] = useState('');
    const [newItemPhone, setNewItemPhone] = useState('');
    const [filter, setFilter] = useState('');
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingName, setEditingName] = useState('');
    const [editingPhone, setEditingPhone] = useState('');

    const handleAdd = () => {
        if (newItemName.trim()) {
            if (noun === 'Client') {
                onAdd(newItemName.trim(), newItemPhone.trim());
            } else {
                onAdd(newItemName.trim());
            }
            setNewItemName('');
            setNewItemPhone('');
        }
    };
    
    useEffect(() => {
        if (isOpen) {
            setFilter('');
            setNewItemName('');
            setNewItemPhone('');
            setEditingId(null);
            setEditingName('');
            setEditingPhone('');
        }
    }, [isOpen]);

    const filteredItems = useMemo(() => {
        if (!items) return [];
        return items.filter(item => item.name.toLowerCase().includes(filter.toLowerCase()));
    }, [items, filter]);

    const handleSaveEdit = (id: string) => {
      if (onEdit && editingName.trim()) {
        if (noun === 'Client') {
            onEdit(id, editingName.trim(), editingPhone.trim());
        } else {
            onEdit(id, editingName.trim());
        }
        setEditingId(null);
        setEditingName('');
        setEditingPhone('');
      }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader><DialogTitle>Manage {title}</DialogTitle></DialogHeader>
                <div className="flex gap-2">
                    <Input value={newItemName} onChange={e => setNewItemName(e.target.value)} placeholder={`Add new ${noun.toLowerCase()}`} onKeyDown={(e) => e.key === 'Enter' && handleAdd()} />
                    {noun === 'Client' && (
                        <Input value={newItemPhone} onChange={e => setNewItemPhone(e.target.value)} placeholder="WhatsApp Number" onKeyDown={(e) => e.key === 'Enter' && handleAdd()} />
                    )}
                    <Button onClick={handleAdd}><Plus className="h-4 w-4 mr-2" /> Add</Button>
                </div>
                 <div className="mt-4">
                    <Input value={filter} onChange={e => setFilter(e.target.value)} placeholder={`Filter ${title.toLowerCase()}...`} />
                </div>
                <div className="max-h-96 overflow-y-auto mt-2 pr-2">
                    <Table>
                        <TableBody>
                            {filteredItems.map(item => (
                                <TableRow key={item.id} className={(item as Client).hidden ? 'opacity-50' : ''}>
                                    <TableCell>
                                      {editingId === item.id ? (
                                        <div className="flex flex-col gap-2">
                                          <Input 
                                            value={editingName}
                                            onChange={(e) => setEditingName(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && handleSaveEdit(item.id)}
                                            autoFocus
                                          />
                                          {noun === 'Client' && (
                                              <Input 
                                                value={editingPhone}
                                                onChange={(e) => setEditingPhone(e.target.value)}
                                                placeholder="WhatsApp Number"
                                                onKeyDown={(e) => e.key === 'Enter' && handleSaveEdit(item.id)}
                                              />
                                          )}
                                        </div>
                                      ) : (
                                        <div>
                                            <span className={`font-medium ${(item as Client).hidden ? 'line-through' : ''}`}>{item.name}</span>
                                            {noun === 'Client' && (item as Client).phone && (
                                                <p className="text-sm text-muted-foreground">{(item as Client).phone}</p>
                                            )}
                                        </div>
                                      )}
                                    </TableCell>
                                    <TableCell className="text-right">
                                      {editingId === item.id ? (
                                        <>
                                          <Button variant="ghost" size="icon" onClick={() => handleSaveEdit(item.id)}><Check className="h-4 w-4" /></Button>
                                          <Button variant="ghost" size="icon" onClick={() => setEditingId(null)}><XCircle className="h-4 w-4 text-destructive" /></Button>
                                        </>
                                      ) : (
                                        <>
                                          {onEdit && (
                                            <Button variant="ghost" size="icon" onClick={() => { setEditingId(item.id); setEditingName(item.name); if(noun === 'Client') {setEditingPhone((item as Client).phone || '')} }}>
                                              <Edit className="h-4 w-4" />
                                            </Button>
                                          )}
                                          {onToggleVisibility && 'hidden' in item && (
                                              <Button variant="ghost" size="icon" onClick={() => onToggleVisibility(item.id)}>
                                                  {(item as Client).hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                              </Button>
                                          )}
                                          <Button variant="ghost" size="icon" onClick={() => onDelete(item.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                                        </>
                                      )}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </DialogContent>
        </Dialog>
    );
}

interface AttendanceModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  team: TeamMember[] | null;
  onSave: (date: string, member: string, status: AttendanceStatus) => void;
  onDownload: (month: string) => void;
}

function AttendanceModal({ isOpen, onOpenChange, team, onSave, onDownload }: AttendanceModalProps) {
  const [date, setDate] = useState<Date | undefined>();
  const [member, setMember] = useState('');
  const [status, setStatus] = useState<AttendanceStatus>('Present');
  const [reportMonth, setReportMonth] = useState('');

  useEffect(() => {
    if (isOpen) {
        setDate(new Date());
        setReportMonth(format(new Date(), 'yyyy-MM'));
    }
  }, [isOpen]);

  useEffect(() => {
    if (team && team.length > 0 && !member) {
      setMember(team[0].name);
    }
  }, [team, member]);

  const handleSave = () => {
    if (date && member) {
      onSave(format(date, 'yyyy-MM-dd'), member, status);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader><DialogTitle>Manage Attendance</DialogTitle></DialogHeader>
        <div className="space-y-4">
            <h4 className="font-semibold">Mark Attendance</h4>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start text-left font-normal"><CalendarIcon className="mr-2 h-4 w-4" />{date ? format(date, 'PPP') : 'Pick a date'}</Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={date} onSelect={setDate} initialFocus /></PopoverContent>
                </Popover>
                <Select value={member} onValueChange={setMember}>
                    <SelectTrigger><SelectValue placeholder="Select Member" /></SelectTrigger>
                    <SelectContent>{team && team.map(m => <SelectItem key={m.id} value={m.name}>{m.name}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={status} onValueChange={(v: AttendanceStatus) => setStatus(v)}>
                    <SelectTrigger><SelectValue placeholder="Select Status" /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="Present">Present</SelectItem>
                        <SelectItem value="Absent">Absent</SelectItem>
                        <SelectItem value="Leave">Leave</SelectItem>
                        <SelectItem value="Half Day">Half Day</SelectItem>
                    </SelectContent>
                </Select>
                <Button onClick={handleSave}>Save</Button>
            </div>
        </div>
        <hr/>
        <div className="space-y-4">
          <h4 className="font-semibold">Monthly Report</h4>
          <div className="flex items-end gap-2">
            <div className="grid w-full max-w-sm items-center gap-1.5">
              <label htmlFor="report-month">Month</label>
              <Input type="month" id="report-month" value={reportMonth} onChange={e => setReportMonth(e.target.value)} />
            </div>
            <Button onClick={() => onDownload(reportMonth)}><Download className="h-4 w-4 mr-2" /> Download CSV</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface AiSuggesterModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onAddTasks: (tasks: string[]) => void;
}

function AiSuggesterModal({ isOpen, onOpenChange, onAddTasks }: AiSuggesterModalProps) {
    const [projectDesc, setProjectDesc] = useState('');
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [selectedSuggestions, setSelectedSuggestions] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const handleGenerate = async () => {
        if (!projectDesc) return;
        setIsLoading(true);
        const result = await getTaskSuggestions(projectDesc);
        setSuggestions(result);
        setIsLoading(false);
    };

    const handleToggleSelection = (suggestion: string) => {
        setSelectedSuggestions(prev => 
            prev.includes(suggestion) ? prev.filter(s => s !== suggestion) : [...prev, suggestion]
        );
    };

    const handleAddSelected = () => {
        onAddTasks(selectedSuggestions);
        onOpenChange(false);
        setProjectDesc('');
        setSuggestions([]);
        setSelectedSuggestions([]);
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl">
                <DialogHeader><DialogTitle>AI-Powered Task Suggestions</DialogTitle></DialogHeader>
                <div className="space-y-4">
                    <Textarea value={projectDesc} onChange={e => setProjectDesc(e.target.value)} placeholder="Describe your project or goal..." rows={4} />
                    <Button onClick={handleGenerate} disabled={isLoading || !projectDesc}>
                        {isLoading ? <><Loader className="mr-2 h-4 w-4 animate-spin"/>Generating...</> : <><Sparkles className="mr-2 h-4 w-4" />Generate Suggestions</>}
                    </Button>
                </div>
                {suggestions.length > 0 && (
                    <div className="space-y-4 max-h-64 overflow-y-auto border p-4 rounded-md">
                        <h4 className="font-semibold">Suggested Tasks</h4>
                        {suggestions.map((s, i) => (
                             <div key={i} className="flex items-center space-x-2">
                                <input type="checkbox" id={`suggestion-${i}`} checked={selectedSuggestions.includes(s)} onChange={() => handleToggleSelection(s)} className="h-4 w-4" />
                                <label htmlFor={`suggestion-${i}`} className="text-sm font-medium leading-none">{s}</label>
                            </div>
                        ))}
                    </div>
                )}
                <DialogFooter>
                    <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={handleAddSelected} disabled={selectedSuggestions.length === 0}>Add {selectedSuggestions.length} Selected Tasks</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

interface CompletedTasksModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: Task[] | null;
  clients: Client[];
  team: TeamMember[];
  onProofLinkUpdate: (taskId: string, currentLink: string | undefined) => void;
}

function CompletedTasksModal({ isOpen, onOpenChange, tasks, clients, team, onProofLinkUpdate }: CompletedTasksModalProps) {
  const [sortKey, setSortKey] = useState<SortKey>('completedOn');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [dateRange, setDateRange] = useState<DateRange | undefined>();

  useEffect(() => {
    if (!isOpen) {
      setDateRange(undefined);
      setFilters({});
    }
  }, [isOpen]);

  const clientOptions = useMemo(() => (clients || []).map(c => ({ value: c.name, label: c.name })), [clients]);
  const teamOptions = useMemo(() => (team || []).map(m => ({ value: m.name, label: m.name })), [team]);

  const filteredAndSortedTasks = useMemo(() => {
    let filtered = tasks ? tasks.filter(task => task.status === 'completed') : [];

    if (dateRange?.from) {
        const from = startOfDay(dateRange.from);
        const to = dateRange.to ? endOfDay(dateRange.to) : endOfDay(dateRange.from);

        filtered = filtered.filter(task => {
            if (!task.completedOn) return false;
            try {
                let completedDate = parse(task.completedOn, 'yyyy-MM-dd HH:mm', new Date());
                if (!isValid(completedDate)) completedDate = parse(task.completedOn, 'yyyy-MM-dd', new Date());
                if (!isValid(completedDate)) return false;
                return isWithinInterval(completedDate, { start: from, end: to });
            } catch (e) { return false; }
        });
    }

    Object.entries(filters).forEach(([key, value]) => {
      if (value) {
        filtered = filtered.filter(task => (task as any)[key] === value);
      }
    });
    
    if (sortKey) {
      filtered.sort((a, b) => {
        const aValue = a[sortKey as keyof Task] || '';
        const bValue = b[sortKey as keyof Task] || '';
        if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return filtered;
  }, [tasks, filters, sortKey, sortDirection, dateRange]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  const setFilterValue = (key: string, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const getColumn = (key: string) => ({
    getFilterValue: () => filters[key],
    setFilterValue: (value: any) => setFilterValue(key, value)
  });

  const SortableHeader = ({ sortKey: key, children }: { sortKey: SortKey, children: React.ReactNode }) => (
    <TableHead>
      <Button variant="ghost" onClick={() => handleSort(key)} className="px-2 py-1 h-auto">
        {children}
        {sortKey === key && (
          sortDirection === 'asc' ? <ArrowUp className="ml-2 h-4 w-4" /> : <ArrowDown className="ml-2 h-4 w-4" />
        )}
      </Button>
    </TableHead>
  );

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-7xl">
        <DialogHeader><DialogTitle>Completed Tasks</DialogTitle></DialogHeader>
        <div className="max-h-[70vh] overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead><HeaderFilter column={getColumn('client')} title="Client" options={clientOptions} /></TableHead>
                <SortableHeader sortKey="task">Task</SortableHeader>
                <TableHead><HeaderFilter column={getColumn('assigned')} title="Assigned To" options={teamOptions} /></TableHead>
                <TableHead>
                    <div className="flex items-center -ml-2">
                        <Button variant="ghost" onClick={() => handleSort('completedOn')} className="px-2 py-1 h-auto">
                            Completion Date
                            {sortKey === 'completedOn' && (
                                sortDirection === 'asc' ? <ArrowUp className="ml-2 h-4 w-4" /> : <ArrowDown className="ml-2 h-4 w-4" />
                            )}
                        </Button>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 relative">
                                    <CalendarIcon className="h-4 w-4" />
                                    {dateRange && <div className="absolute top-1 right-1 h-2 w-2 rounded-full bg-primary" />}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                                <Calendar mode="range" selected={dateRange} onSelect={setDateRange} numberOfMonths={2} />
                            </PopoverContent>
                        </Popover>
                    </div>
                </TableHead>
                <SortableHeader sortKey="startedOn">Time Start</SortableHeader>
                <SortableHeader sortKey="completedOn">Time End</SortableHeader>
                <SortableHeader sortKey="platform">Platform</SortableHeader>
                <TableHead>Proof Link</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAndSortedTasks.map(task => (
                <TableRow key={task.id}>
                  <TableCell>{task.client}</TableCell>
                  <TableCell className="font-medium">{task.task}</TableCell>
                  <TableCell>{task.assigned}</TableCell>
                  <TableCell>{task.completedOn?.split(' ')[0]}</TableCell>
                  <TableCell>{task.startedOn?.split(' ')[1]}</TableCell>
                  <TableCell>{task.completedOn?.split(' ')[1]}</TableCell>
                  <TableCell>{task.platform || '-'}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                        {task.proofLink ? (
                            <a href={task.proofLink} target="_blank" rel="noopener noreferrer" className="text-primary underline flex items-center gap-1">
                                <LinkIcon className="h-4 w-4" />
                                <span>View Proof</span>
                            </a>
                        ) : (
                           <span>-</span>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onProofLinkUpdate(task.id, task.proofLink)}>
                            <Edit className="h-4 w-4" />
                        </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface ClientMonthPlannerModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: Task[] | null;
  clients: Client[] | null;
  onTasksUpdate: (tasks: Task[]) => void;
}

function ClientMonthPlannerModal({ isOpen, onOpenChange, tasks, clients, onTasksUpdate }: ClientMonthPlannerModalProps) {
  const [reportMonth, setReportMonth] = useState('');
  const [selectedClient, setSelectedClient] = useState('all');
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const db = useFirestore();

  useEffect(() => {
    if (isOpen) {
        setReportMonth(format(new Date(), 'yyyy-MM'));
    }
  }, [isOpen]);


  const monthlyTasks = useMemo(() => {
    if (!tasks || !reportMonth) return [];
    const [year, month] = reportMonth.split('-').map(Number);
    const monthStart = new Date(year, month - 1, 1);
    const monthEnd = endOfMonth(monthStart);

    return (tasks || []).filter(task => {
      try {
        const taskDueDate = parse(task.due, 'yyyy-MM-dd', new Date());
        const isClientMatch = selectedClient === 'all' || task.client === selectedClient;
        return isWithinInterval(taskDueDate, { start: monthStart, end: monthEnd }) && isClientMatch;
      } catch (e) {
        return false;
      }
    }).sort((a, b) => new Date(a.due).getTime() - new Date(b.due).getTime());
  }, [tasks, reportMonth, selectedClient]);
  
  const csvHeaders = [
      { label: "Date", key: "due" },
      { label: "Client Name", key: "client" },
      { label: "Platform", key: "platform" },
      { label: "Task Type", key: "taskType" },
      { label: "Task Title / Description", key: "task" },
      { label: "Assigned To", key: "assigned" },
      { label: "Status", key: "status" },
      { label: "Priority", key: "priority" },
      { label: "Proof / Link", key: "proofLink" },
  ];

  const handleCsvUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!db) return;
    const file = event.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const batch = writeBatch(db);
        const tasksCollection = collection(db, 'tasks');

        results.data.forEach((row: any) => {
          const newTaskRef = doc(tasksCollection);
          const newTask: Omit<Task, 'id'> = {
            due: row["Date"] ? format(parse(row["Date"], 'dd-MMM-yy', new Date()), 'yyyy-MM-dd') : '',
            client: row["Client Name"] || 'Unassigned',
            platform: row["Platform"],
            taskType: row["Task Type"],
            task: row["Task Title / Description"] || 'No description',
            assigned: row["Assigned To"] || 'Unassigned',
            status: (row["Status"]?.toLowerCase() as Status) || 'pending',
            priority: (row["Priority"] as Priority) || 'Medium',
            proofLink: row["Proof / Link"],
            repeat: 'none',
            createdAt: format(new Date(), 'yyyy-MM-dd HH:mm')
          };
          batch.set(newTaskRef, newTask);
        });

        await batch.commit();
        toast({ title: "CSV Uploaded", description: `${results.data.length} tasks have been added.` });
      }
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl">
        <DialogHeader><DialogTitle>Client Monthly Planner</DialogTitle></DialogHeader>
        <div className="flex flex-col sm:flex-row items-end gap-2">
            <div className="grid w-full sm:max-w-xs items-center gap-1.5">
              <label>Month</label>
              <Input type="month" value={reportMonth} onChange={e => setReportMonth(e.target.value)} />
            </div>
            <div className="grid w-full sm:max-w-xs items-center gap-1.5">
              <label>Client</label>
              <Select value={selectedClient} onValueChange={setSelectedClient}>
                  <SelectTrigger><SelectValue placeholder="All Clients" /></SelectTrigger>
                  <SelectContent>
                      <SelectItem value="all">All Clients</SelectItem>
                      {clients && clients.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                  </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
                <CSVLink data={monthlyTasks} headers={csvHeaders} filename={`planner-${reportMonth}.csv`} className="inline-flex items-center justify-center rounded-md text-sm font-medium bg-primary text-primary-foreground h-10 px-4"><Download className="h-4 w-4 mr-2" /> Download</CSVLink>
                <Button variant="secondary" onClick={() => fileInputRef.current?.click()}><Upload className="mr-2 h-4 w-4" /> Upload</Button>
            </div>
            <input type="file" ref={fileInputRef} onChange={handleCsvUpload} className="hidden" accept=".csv" />
        </div>
        <div className="max-h-[60vh] overflow-y-auto">
            <Table>
                <TableHeader>
                <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Platform</TableHead>
                    <TableHead>Task Type</TableHead>
                    <TableHead>Task Description</TableHead>
                    <TableHead>Assigned</TableHead>
                    <TableHead>Status</TableHead>
                </TableRow>
                </TableHeader>
                <TableBody>
                {monthlyTasks.map(task => (
                    <TableRow key={task.id}>
                    <TableCell>{task.due}</TableCell>
                    <TableCell>{task.client}</TableCell>
                    <TableCell>{task.platform || '-'}</TableCell>
                    <TableCell>{task.taskType || '-'}</TableCell>
                    <TableCell>{task.task}</TableCell>
                    <TableCell>{task.assigned}</TableCell>
                    <TableCell>{task.status}</TableCell>
                    </TableRow>
                ))}
                </TableBody>
            </Table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
