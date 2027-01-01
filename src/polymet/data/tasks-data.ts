import type { Task } from "@/polymet/lib/types";

/** Live task list, hydrated from squadcot-service (already scoped to the member's role). */
export const seedTasks: Task[] = [];

export function syncTaskData(tasks: Task[]) {
  seedTasks.length = 0;
  seedTasks.push(...tasks);
}
