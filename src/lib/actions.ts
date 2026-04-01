"use server";

import { suggestTasks, type SuggestTasksInput } from '@/ai/flows/ai-task-suggestions';

export async function getTaskSuggestions(projectDescription: string): Promise<string[]> {
  if (!projectDescription) {
    return [];
  }
  
  const input: SuggestTasksInput = { projectDescription };
  
  try {
    const result = await suggestTasks(input);
    return result.suggestedTasks || [];
  } catch (error) {
    console.error('AI task suggestion failed:', error);
    return [];
  }
}
