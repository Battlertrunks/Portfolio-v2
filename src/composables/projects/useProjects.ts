import { ref } from "vue";
import {
  getProjects,
  createNewProject,
  // updateProjects,
  updateExistingProject
} from "@/api/projects";
import { type Project } from "@/types";
import type { ProjectDraft } from '@/features/admin/projects/adminProjects';


export function useProjects(){
  const projects = ref<Project[]>([]);

  const project = ref<Project>();

  const isLoading = ref<boolean>(false);
  const error = ref<string | null>(null);

  async function fetchProjects() {
    isLoading.value = true;
    error.value = null;

    try {
      projects.value = await getProjects();
    } catch (err: unknown) {
      error.value = err instanceof Error ? err.message : "Unknown error";
    } finally {
      isLoading.value = false;
    }
  }

  async function createProject(proj: ProjectDraft): Promise<void> {
    isLoading.value = true;
    error.value = null;

    try {
      project.value = await createNewProject(proj);
    } catch (err: unknown) {
      error.value = err instanceof Error ? err.message : "Unable to create project: Unknown error";
    } finally {
      isLoading.value = false;
    }
  }

  async function updateProject(proj: Project): Promise<void> {
    isLoading.value = true;
    error.value = null;

    try {
      project.value = await updateExistingProject(proj);
    } catch (err: unknown) {
      error.value = err instanceof Error ? err.message : "Unable to update the project: Unknown error";
    } finally {
      isLoading.value = false;
    }
  }

  return {
    projects,
    project,
    isLoading,
    error,
    fetchProjects,
    createProject,
    updateProject
  };
}
