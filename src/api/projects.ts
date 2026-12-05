import type { ProjectDraft } from "@/features/admin/projects/adminProjects";
import type { Project } from "@/types";

/**
 * Gets the entire list of the saved projects by the user
 * @returns {Project[]} - the entire project list
 */
export async function getProjects(): Promise<Project[]> {
  const response: Response = await fetch("/api/projects/");

  if (!response.ok) {
    throw new Error("Unable to fetch the projects");
  }

  return response.json();
}

/**
 * Adds new projects to the user's saved project listing
 * @param proj {ProjectDraft} - the properties of the project to save
 * @returns {Promise<Project>} - The HTTP response of the newly created project
 */
export async function createNewProject(proj: ProjectDraft): Promise<Project> {
  const response: Response = await fetch("/api/projects/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(proj),
  });

  if (!response.ok) {
    throw new Error("Unable to create the project");
  }

  const result = await response.json();
  return result;
}

/**
 * Updates an existing project's stored properties
 * @param proj {Project} - the project to persist, including its id
 * @returns {Promise<Project>} - The HTTP response of the updated project
 */
export async function updateExistingProject(proj: Project): Promise<Project> {
  const response: Response = await fetch(`/api/projects/${proj.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(proj),
  });

  if (!response.ok) {
    throw new Error("Unable to update the project");
  }

  const result = await response.json();
  return result;
}
