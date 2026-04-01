
export type Status = "pending" | "inprogress" | "completed";
export type Repeat = "none" | "daily" | "weekly" | "fortnightly" | "monthly" | "one-day-gap";
export type AttendanceStatus = "Present" | "Absent" | "Leave" | "Half Day";
export type Priority = "Low" | "Medium" | "High";

export interface Task {
  id: string;
  client: string;
  task: string;
  assigned: string;
  status: Status;
  priority?: Priority;
  due: string;
  repeat: Repeat;
  proofLink?: string;
  startedOn?: string; // YYYY-MM-DD HH:mm
  completedOn?: string; // YYYY-MM-DD HH:mm
  createdAt?: string; // YYYY-MM-DD HH:mm
  platform?: string;
  taskType?: string;
}

export interface Client {
  id: string;
  name: string;
  hidden?: boolean;
  phone?: string;
}

export interface TeamMember {
  id: string;
  name: string;
}

export interface AttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  member: string; // name of team member
  status: AttendanceStatus;
}

    