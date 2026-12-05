import { ref } from "vue";
import { getProjects, createNewProject, updateExistingProject } from "@/api/projects";
import { type Project } from "@/types";
import type { ProjectDraft } from "@/features/admin/projects/adminProjects";

/**
 * Shared project state and actions for fetching, creating, and updating projects.
 *
 * Each call creates an independent cache, so a component that edits a project
 * sees its own loading and error state.
 */
export function useProjects() {
  const projects = ref<Project[]>([]);

  const project = ref<Project>();

  const isLoading = ref<boolean>(false);
  const error = ref<string | null>(null);

  /** Fetches the saved projects and caches them locally. */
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

  /**
   * Creates a new project from the draft and caches the persisted response.
   * @param proj {ProjectDraft} - the properties of the project to save
   */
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

  /**
   * Updates an existing project and caches the persisted response.
   * @param proj {Project} - the project to persist, including its id
   * @returns The persisted project from the API, or undefined when the request fails
   */
  async function updateProject(proj: Project): Promise<Project | undefined> {
    isLoading.value = true;
    error.value = null;

    try {
      const result = await updateExistingProject(proj);
      project.value = result;
      return result;
    } catch (err: unknown) {
      error.value =
        err instanceof Error ? err.message : "Unable to update the project: Unknown error";
      return undefined;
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
    updateProject,
  };
}
