<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from "vue";

import AdminCollectionView from "@/components/admin/AdminCollectionView.vue";
import AdminProjectRow from "@/features/admin/projects/AdminProjectRow.vue";
import ProjectEditor from "@/features/admin/projects/ProjectEditor.vue";
import { type AdminProject, type ProjectDraft } from "@/features/admin/projects/adminProjects";
import { useProjects } from "@/composables/projects/useProjects";
import type { Project } from "@/types";

const projects = ref<AdminProject[]>([]);
const loading = ref<boolean>(true);
const loadError = ref<string | null>(null);

const projectCreationError = ref<string | null>(null);

const showArchived = ref(false);
const editor = ref<{ project?: AdminProject }>();
const announcement = ref("");
const collection = useTemplateRef("collection");

const {
  projects: fetchedProjects,
  project: createdProject,
  error,
  fetchProjects,
  createProject,
} = useProjects();

async function loadProjects(): Promise<void> {
  try {
    await fetchProjects();

    if (error.value !== null) {
      loadError.value = error.value;
      return;
    }

    projects.value = fetchedProjects.value.map((project) => ({
      ...project,
      archived: false,
      media: project.media ?? [],
    }));
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : "Failed to load projects";
  } finally {
    loading.value = false;
  }
}

onMounted(loadProjects);

/**
 * Adds a new project to the cached list
 * @param {ProjectDraft} draft - Contains the properties of the project
 */
async function saveProject(draft: ProjectDraft): Promise<void> {
  try {
    await createProject(draft);

    if (error.value !== null) {
      projectCreationError.value = error.value;
      return;
    }

    if (!createdProject.value) {
      projectCreationError.value = "Project was returned.";
      return;
    }

    projects.value.push({
      ...createdProject.value,
      archived: false,
      media: createdProject.value.media ?? [],
    });
    showArchived.value = false;
  } catch (error: unknown) {
    projectCreationError.value =
      error instanceof Error ? error.message : "Unable to create a project.";
    return;
  }

  announcement.value = `${draft.title} added.`;
  editor.value = undefined;
}

/**
 * Replaces the cached item with the API's persisted project so the live list updates.
 * @param {Project} updated - The project returned by the backend
 */
function onProjectUpdated(updated: Project): void {
  projects.value = projects.value.map((project) =>
    project.id === updated.id
      ? { ...updated, archived: project.archived, media: updated.media ?? [] }
      : project,
  );
  announcement.value = `${updated.title} updated.`;
  editor.value = undefined;
}

/**
 * Makes active projects go to the archive
 * @param {AdminProject} project - The project being archived
 */
function toggleArchive(project: AdminProject): void {
  project.archived = !project.archived;
  announcement.value = `${project.title} ${project.archived ? "archived" : "restored"}.`;
  void collection.value?.focusCurrentFilter();
}

/**
 * Deletes the project from the database
 * @param {AdminProject} project - The project being deleted
 */
function deleteProject(project: AdminProject): void {
  projects.value = projects.value.filter(({ id }) => id !== project.id);
  announcement.value = `${project.title} deleted.`;
  void collection.value?.focusCurrentFilter();
}
</script>

<template>
  <p v-if="loading" role="status">Loading Projects...</p>
  <p v-else-if="loadError !== null" role="alert">Could not load projects: {{ loadError }}</p>
  <AdminCollectionView
    v-else
    ref="collection"
    v-model:show-archived="showArchived"
    title="Manage projects"
    description="Changes are available for this visit only."
    item-label="project"
    items-label="projects"
    :items="projects"
    :announcement="announcement"
    @add="editor = {}"
  >
    <template #row="{ item: project }">
      <AdminProjectRow
        :project="project"
        @edit="editor = { project }"
        @toggle-archive="toggleArchive(project)"
        @delete="deleteProject(project)"
      />
    </template>

    <template #editor>
      <ProjectEditor
        v-if="editor"
        :project="editor.project"
        @save="saveProject"
        @updated="onProjectUpdated"
        @cancel="editor = undefined"
      />
    </template>
  </AdminCollectionView>
</template>
