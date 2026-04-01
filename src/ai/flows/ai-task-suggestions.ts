'use server';

/**
 * @fileOverview This file defines a Genkit flow for AI-powered task suggestions.
 *
 * It analyzes project context and suggests relevant tasks to ensure comprehensive task coverage and improve team efficiency.
 * The flow takes a project description as input and returns a list of suggested tasks.
 *
 * @fileOverview AI-powered task suggestion flow.
 *  - `suggestTasks`: Analyzes project context and suggests relevant tasks.
 *  - `SuggestTasksInput`: Input type for the `suggestTasks` function.
 *  - `SuggestTasksOutput`: Output type for the `suggestTasks` function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SuggestTasksInputSchema = z.object({
  projectDescription: z
    .string()
    .describe('A detailed description of the project context.'),
});
export type SuggestTasksInput = z.infer<typeof SuggestTasksInputSchema>;

const SuggestTasksOutputSchema = z.object({
  suggestedTasks: z
    .array(z.string())
    .describe('A list of suggested tasks based on the project description.'),
});
export type SuggestTasksOutput = z.infer<typeof SuggestTasksOutputSchema>;

export async function suggestTasks(input: SuggestTasksInput): Promise<SuggestTasksOutput> {
  return suggestTasksFlow(input);
}

const suggestTasksPrompt = ai.definePrompt({
  name: 'suggestTasksPrompt',
  input: {schema: SuggestTasksInputSchema},
  output: {schema: SuggestTasksOutputSchema},
  prompt: `You are an AI assistant helping project managers by suggesting tasks based on the project description.

  Analyze the project description provided and suggest a list of tasks that need to be done to complete the project successfully.
  Be specific and provide actionable tasks.

  Project Description: {{{projectDescription}}}

  Return the tasks as a JSON array of strings.
  `, // Ensure output is a JSON array of strings
});

const suggestTasksFlow = ai.defineFlow(
  {
    name: 'suggestTasksFlow',
    inputSchema: SuggestTasksInputSchema,
    outputSchema: SuggestTasksOutputSchema,
  },
  async input => {
    const {output} = await suggestTasksPrompt(input);
    return output!;
  }
);
