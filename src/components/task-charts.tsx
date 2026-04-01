"use client"

import { useMemo } from 'react';
import type { Task, TeamMember } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartConfig,
} from "@/components/ui/chart"
import { BarChart, Bar, XAxis, YAxis, Legend, CartesianGrid } from 'recharts';
import { isToday, parse } from 'date-fns';


const chartConfigTeam = {
  pending: { label: "Pending", color: "hsl(var(--chart-1))" },
  inprogress: { label: "In Progress", color: "hsl(var(--chart-2))" },
  completed: { label: "Completed", color: "hsl(var(--chart-3))" },
} satisfies ChartConfig;

export function TaskCharts({ tasks, team }: { tasks: Task[] | null, team: TeamMember[] | null }) {

  const teamData = useMemo(() => {
    if (!tasks || !team) return [];
    
    const todayTasks = tasks.filter(task => {
        try {
            return isToday(parse(task.due, 'yyyy-MM-dd', new Date()));
        } catch (e) {
            return false;
        }
    });

    return team.map(member => {
      const memberTasks = todayTasks.filter(t => t.assigned === member.name);
      const total = memberTasks.length;
      return {
        name: member.name,
        displayName: `${member.name} (${total})`,
        total,
        pending: memberTasks.filter(t => t.status === 'pending').length,
        inprogress: memberTasks.filter(t => t.status === 'inprogress').length,
        completed: memberTasks.filter(t => t.status === 'completed').length,
      };
    });
  }, [tasks, team]);

  if (!tasks || !team) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Team Performance (Today)</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfigTeam} className="w-full h-60">
          <BarChart data={teamData} layout="vertical" stackOffset="expand" margin={{right: 20, left: 20}}>
            <CartesianGrid horizontal={false} />
            <YAxis
              dataKey="displayName"
              type="category"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
              tick={{ fill: 'hsl(var(--foreground))' }}
              width={100}
            />
            <XAxis type="number" hide={true} />
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent hideLabel />}
            />
            <Legend content={({ payload }) => (
              <div className="flex justify-center gap-4 mt-4">
                {payload?.map((entry) => (
                  <div key={entry.value} className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }}></div>
                    <span className="text-sm text-muted-foreground">{entry.value}</span>
                  </div>
                ))}
              </div>
            )} />
            <Bar dataKey="completed" stackId="a" fill="var(--color-completed)" radius={[0, 4, 4, 0]} />
            <Bar dataKey="inprogress" stackId="a" fill="var(--color-inprogress)" />
            <Bar dataKey="pending" stackId="a" fill="var(--color-pending)" radius={[4, 0, 0, 4]} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
